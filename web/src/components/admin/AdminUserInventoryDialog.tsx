import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Package, Plus } from '@phosphor-icons/react'
import { useI18n } from '../../i18n'
import {
  listAdminInventoryApi,
  removeAdminInventoryItemApi,
  saveAdminInventoryItemApi,
} from '../../services/adminService'
import type { AdminInventoryChange, AdminInventoryItem, AdminManagedUser } from '../../types/admin'
import { AdminAsyncState } from './AdminAsyncState'
import { AdminDialog } from './AdminDialog'

interface InventoryDraft {
  mode: 'grant' | 'edit' | 'remove'
  itemId: number | null
  equipped: boolean
  charges: string
  expiry: string
}

function localTime(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function draftFor(mode: InventoryDraft['mode'], item?: AdminInventoryItem): InventoryDraft {
  const expiry = item?.expires_at
    ? new Date(item.expires_at)
    : new Date(Date.now() + (item?.suggested_minutes ?? 30) * 60_000)
  return {
    mode,
    itemId: item?.id ?? null,
    equipped: item?.equipped ?? false,
    charges: String(item?.charges || item?.suggested_charges || 1),
    expiry: localTime(expiry),
  }
}

export function AdminUserInventoryDialog({ user, onClose, onChanged }: {
  user: AdminManagedUser
  onClose: () => void
  onChanged: () => void
}) {
  const { t, lang } = useI18n()
  const vi = lang === 'vi'
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [items, setItems] = useState<AdminInventoryItem[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [draft, setDraft] = useState<InventoryDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const mode = draft?.mode
  const item = items?.find((entry) => entry.id === draft?.itemId)
  const owned = items?.filter((entry) => entry.owned) ?? []
  const available = items?.filter((entry) => !entry.owned
    && (entry.slot !== 'booster' || entry.booster_kind)) ?? []
  const slots = vi
    ? { car: 'Xe', frame: 'Khung', nameplate: 'Nền tên', booster: 'Vật phẩm tiêu hao' }
    : { car: 'Car', frame: 'Frame', nameplate: 'Nameplate', booster: 'Consumable' }
  const retired = vi ? 'Đã ẩn khỏi cửa hàng' : 'Hidden from the shop'
  const grantLabel = vi ? 'Cấp vật phẩm' : 'Grant item'
  const editLabel = vi ? 'Chỉnh vật phẩm' : 'Edit item'
  const removeLabel = vi ? 'Thu hồi' : 'Revoke'

  useEffect(() => {
    let cancelled = false
    listAdminInventoryApi(user.id)
      .then((data) => {
        if (cancelled) return
        setItems(data)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : t.adminLoadError)
      })
    return () => { cancelled = true }
  }, [user.id, reloadKey, t.adminLoadError])

  useEffect(() => {
    if (mode) formRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [mode])

  function openDraft(next: InventoryDraft) {
    setDraft(next)
    setFormError(null)
    setNotice(null)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || !item || saving) return
    let change: AdminInventoryChange = { equipped: draft.equipped }
    if (draft.mode !== 'remove' && item.slot === 'booster') {
      if (item.booster_kind === 'xp_multiplier') {
        const date = new Date(draft.expiry)
        if (!(date.getTime() > Date.now())) {
          setFormError(vi ? 'Chọn thời điểm hết hạn trong tương lai.' : 'Choose an expiry in the future.')
          return
        }
        change = { expires_at: date.toISOString() }
      } else {
        const quantity = Number(draft.charges)
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 4_294_967_295) {
          setFormError(vi ? 'Nhập số lượt sử dụng hợp lệ.' : 'Enter a valid number of uses.')
          return
        }
        change = { charges: quantity }
      }
    }
    setSaving(true)
    setFormError(null)
    try {
      if (draft.mode === 'remove') {
        await removeAdminInventoryItemApi(user.id, item.id)
      } else {
        await saveAdminInventoryItemApi(user.id, item.id, change)
      }
      setDraft(null)
      setItems(null)
      setReloadKey((key) => key + 1)
      setNotice(draft.mode === 'remove'
        ? (vi ? `Đã thu hồi ${item.name}.` : `Revoked ${item.name}.`)
        : (vi ? `Đã lưu ${item.name}.` : `Saved ${item.name}.`))
      onChanged()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t.adminSaveError)
    } finally {
      setSaving(false)
    }
  }

  const title = mode === 'grant' ? grantLabel : mode === 'edit' ? editLabel : mode === 'remove' ? removeLabel
    : (vi ? 'Vật phẩm người chơi' : 'Player inventory')

  return (
    <AdminDialog
      open
      title={title}
      scope={user.name}
      busy={saving}
      onClose={onClose}
      footer={draft && (
        <div className="admin-dialog-actions">
          <button type="button" className="video-ghost-btn" disabled={saving} onClick={() => setDraft(null)}>
            {t.cancel}
          </button>
          <button type="submit" form={formId}
            className={mode === 'remove' ? 'admin-btn is-danger' : 'video-primary-btn'}
            disabled={saving || !item}>
            {saving && <span className="video-spinner is-small" aria-hidden="true" />}
            {mode === 'remove' ? removeLabel : mode === 'grant' ? grantLabel : t.save}
          </button>
        </div>
      )}
    >
      {draft ? (
        <form id={formId} ref={formRef} className="admin-form" onSubmit={(event) => void submit(event)}>
          {mode === 'grant' ? (
            <label className="admin-field">
              <span>{vi ? 'Chọn vật phẩm' : 'Choose an item'}</span>
              <select value={draft.itemId ?? ''} disabled={saving} data-autofocus required
                onChange={(event) => setDraft(draftFor('grant', available.find((entry) => entry.id === Number(event.target.value))))}>
                <option value="">{vi ? 'Chọn từ danh mục' : 'Select from the catalogue'}</option>
                {available.map((entry) => (
                  <option value={entry.id} key={entry.id}>
                    {entry.name} · {slots[entry.slot]}{entry.active ? '' : ` · ${retired}`}
                  </option>
                ))}
              </select>
            </label>
          ) : <strong>{item?.name}</strong>}
          {mode === 'remove' ? (
            <p className="admin-field-hint" tabIndex={-1} data-autofocus>
              {item?.equipped
                ? (vi ? 'Vật phẩm sẽ bị gỡ khỏi trang bị của người chơi.' : 'This item will be removed from the player’s equipment.')
                : (vi ? 'Vật phẩm sẽ bị xóa khỏi kho của người chơi.' : 'This item will be removed from the player’s inventory.')}
            </p>
          ) : item?.slot === 'booster' ? (
            item.booster_kind === 'xp_multiplier' ? (
              <label className="admin-field">
                <span>{vi ? 'Hết hạn lúc (giờ địa phương)' : 'Expires at (local time)'}</span>
                <input type="datetime-local" required value={draft.expiry} disabled={saving}
                  data-autofocus={mode === 'edit' ? '' : undefined}
                  onChange={(event) => setDraft({ ...draft, expiry: event.target.value })} />
              </label>
            ) : (
              <label className="admin-field">
                <span>{vi ? 'Số lượt sử dụng còn lại' : 'Remaining uses'}</span>
                <input type="number" required min={1} max={4_294_967_295} step={1} value={draft.charges}
                  disabled={saving} data-autofocus={mode === 'edit' ? '' : undefined}
                  onChange={(event) => setDraft({ ...draft, charges: event.target.value })} />
              </label>
            )
          ) : item && (
            <label className="admin-inventory-check">
              <input type="checkbox" checked={draft.equipped} disabled={saving}
                data-autofocus={mode === 'edit' ? '' : undefined}
                onChange={(event) => setDraft({ ...draft, equipped: event.target.checked })} />
              <span>{vi ? 'Trang bị vật phẩm' : 'Equip this item'}</span>
            </label>
          )}
          {formError && <p className="video-import-error" role="alert">{formError}</p>}
        </form>
      ) : (
        <div className="admin-inventory">
          {notice && <p className="admin-field-hint" role="status">{notice}</p>}
          {items && (
            <div className="admin-inventory-toolbar">
              <button type="button" className="video-primary-btn" disabled={!available.length}
                onClick={() => openDraft(draftFor('grant'))}>
                <Plus size={16} /> {grantLabel}
              </button>
            </div>
          )}
          <AdminAsyncState loading={!items && !loadError} error={loadError} rows={3}
            onRetry={() => { setLoadError(null); setReloadKey((key) => key + 1) }}
            empty={owned.length === 0} emptyIcon={<Package size={22} />}
            emptyText={vi ? 'Người chơi chưa có vật phẩm.' : 'This player has no items yet.'}>
            <ul className="admin-list">
              {owned.map((entry) => (
                <li key={entry.id} className="admin-row admin-inventory-row">
                  <div className="admin-row-main">
                    <strong>{entry.name}</strong>
                    <div className="admin-row-meta">
                      <span className="admin-chip">{slots[entry.slot]}</span>
                      {entry.equipped && <span className="admin-chip is-xp">{vi ? 'Đang trang bị' : 'Equipped'}</span>}
                      {!entry.active && <span className="admin-chip">{retired}</span>}
                      {entry.slot === 'booster' && (entry.expires_at
                        ? <span>{vi ? 'Hết hạn' : 'Expires'} {new Date(entry.expires_at).toLocaleString(lang)}</span>
                        : <span>{entry.charges} {vi ? 'lượt' : 'uses'}</span>)}
                    </div>
                  </div>
                  <div className="admin-row-actions">
                    <button type="button" className="admin-btn is-quiet" onClick={() => openDraft(draftFor('edit', entry))}
                      aria-label={`${t.adminEdit} ${entry.name}`}>{t.adminEdit}</button>
                    <button type="button" className="admin-btn is-danger" onClick={() => openDraft(draftFor('remove', entry))}
                      aria-label={`${removeLabel} ${entry.name}`}>{removeLabel}</button>
                  </div>
                </li>
              ))}
            </ul>
          </AdminAsyncState>
        </div>
      )}
    </AdminDialog>
  )
}
