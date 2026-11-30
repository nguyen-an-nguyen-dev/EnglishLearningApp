import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowClockwise,
  CheckCircle,
  Package,
  PencilSimple,
  UsersThree,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { useI18n } from '../../i18n'
import { useAuth } from '../../context/AuthContext'
import { useWallet } from '../../context/WalletContext'
import { listAdminUsersApi, updateAdminUserApi } from '../../services/adminService'
import type { AdminManagedRole, AdminManagedUser, AdminUserPatchPayload } from '../../types/admin'
import { formatCompact } from '../../utils/format'
import { AdminDialog } from './AdminDialog'
import { AdminAsyncState } from './AdminAsyncState'
import { AdminUserInventoryDialog } from './AdminUserInventoryDialog'
import { Avatar } from '../Avatar'

const PAGE_SIZE = 25

interface UserDraft {
  original: AdminManagedUser
  role: AdminManagedRole
  xp: string
  coins: string
  streak: string
  racePoints: string
}

function draftFrom(user: AdminManagedUser): UserDraft {
  return {
    original: user,
    role: user.role,
    xp: String(user.xp),
    coins: String(user.coins),
    streak: String(user.streak),
    racePoints: String(user.race_points),
  }
}

function formatDate(value: string | null, lang: string): string {
  if (!value) return lang === 'vi' ? 'Chưa hoạt động' : 'No activity yet'
  return new Date(value).toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function AdminUsersPanel() {
  const { t, lang } = useI18n()
  const { user: signedIn, refreshUser } = useAuth()
  const { refresh: refreshWallet } = useWallet()
  const vi = lang === 'vi'
  const learnerLabel = vi ? 'Học viên' : 'Learner'
  const adminLabel = vi ? 'Quản trị viên' : 'Administrator'
  const inventoryLabel = vi ? 'Vật phẩm' : 'Inventory'
  const progressionLabel = vi ? 'Điều chỉnh tiến độ' : 'Edit progress'
  const [users, setUsers] = useState<AdminManagedUser[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<'' | AdminManagedRole>('')
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [draft, setDraft] = useState<UserDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [inventoryUser, setInventoryUser] = useState<AdminManagedUser | null>(null)

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      void listAdminUsersApi({ search: search.trim(), role, limit: PAGE_SIZE, offset: page * PAGE_SIZE })
        .then((result) => {
          if (cancelled) return
          const lastPage = Math.max(0, Math.ceil(result.total / PAGE_SIZE) - 1)
          if (page > lastPage) {
            setPage(lastPage)
            return
          }
          setUsers(result.users)
          setTotal(result.total)
          setLoading(false)
          setLoadError(null)
        })
        .catch((error: unknown) => {
          if (cancelled) return
          setLoadError(error instanceof Error ? error.message : t.adminLoadError)
          setLoading(false)
        })
    }, search.trim() ? 220 : 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [search, role, page, reloadKey, t.adminLoadError])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5_000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function reload() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || saving) return
    const values = {
      xp: Number(draft.xp),
      coins: Number(draft.coins),
      streak: Number(draft.streak),
      racePoints: Number(draft.racePoints),
    }
    if ([draft.xp, draft.coins, draft.streak, draft.racePoints].some((value) => !value.trim())
      || Object.values(values).some((value) => !Number.isSafeInteger(value) || value < 0)) {
      setFormError(vi ? 'Nhập số nguyên không âm cho XP, RC, chuỗi ngày và điểm đua.'
        : 'Enter non-negative whole numbers for XP, RC, streak and race points.')
      return
    }

    const original = draft.original
    const payload: AdminUserPatchPayload = {}
    if (values.xp !== original.xp) payload.xp = values.xp
    if (values.coins !== original.coins) payload.coins = values.coins
    if (values.streak !== original.streak) payload.streak = values.streak
    if (values.racePoints !== original.race_points) payload.race_points = values.racePoints
    if (draft.role !== original.role) payload.role = draft.role
    if (Object.keys(payload).length === 0) {
      setDraft(null)
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const updated = await updateAdminUserApi(original.id, payload)
      if (role && updated.role !== role) reload()
      else setUsers((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)))
      if (updated.id === signedIn?.id) {
        void refreshUser()
        refreshWallet()
      }
      setDraft(null)
      setNotice({ tone: 'ok', text: vi ? `Đã cập nhật ${updated.name}.` : `Updated ${updated.name}.` })
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t.adminSaveError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="admin-panel" aria-labelledby="admin-users-title">
      <div className="admin-toolbar">
        <div className="admin-toolbar-copy">
          <h2 id="admin-users-title">{vi ? 'Tài khoản người dùng' : 'User accounts'} ({total})</h2>
          <p>{vi ? 'Điều chỉnh tiến độ, phân quyền và quản lý vật phẩm theo tài khoản.'
            : 'Manage progress, roles and inventory for each account.'}</p>
        </div>
        <div className="admin-shop-toolbar-actions">
          <input
            type="search"
            className="admin-shop-search"
            value={search}
            onChange={(event) => {
              setLoading(true)
              setPage(0)
              setSearch(event.target.value)
            }}
            placeholder={vi ? 'Tìm tên hoặc email…' : 'Search name or email…'}
            aria-label={vi ? 'Tìm người dùng' : 'Search users'}
          />
          <select
            className="admin-shop-search"
            value={role}
            onChange={(event) => {
              setLoading(true)
              setPage(0)
              setRole(event.target.value as '' | AdminManagedRole)
            }}
            aria-label={vi ? 'Lọc vai trò' : 'Filter by role'}
          >
            <option value="">{vi ? 'Mọi vai trò' : 'All roles'}</option>
            <option value="learner">{learnerLabel}</option>
            <option value="admin">{adminLabel}</option>
          </select>
          <button type="button" className="admin-btn is-quiet" onClick={reload} aria-label={t.retry}>
            <ArrowClockwise size={15} />
          </button>
        </div>
      </div>

      {notice && (
        <div className={`video-toast is-${notice.tone}`} role="status">
          {notice.tone === 'ok' ? <CheckCircle size={16} weight="fill" /> : <WarningCircle size={16} weight="fill" />}
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label={t.close}>
            <X size={14} />
          </button>
        </div>
      )}

      <AdminAsyncState
        loading={loading}
        error={loadError}
        onRetry={reload}
        empty={!loading && !loadError && users.length === 0}
        emptyIcon={<UsersThree size={22} weight="fill" aria-hidden="true" />}
        emptyText={vi ? 'Không có tài khoản nào khớp.' : 'No matching accounts.'}
        rows={6}
        thumb
      >
        <ul className="admin-list is-video">
          {users.map((user) => (
            <li className="admin-row admin-user-row" key={user.id}>
              <Avatar size={36} className="admin-user-avatar" />
              <div className="admin-row-main">
                <strong>{user.name}</strong>
                <div className="admin-row-meta">
                  <span className="admin-chip">{user.email}</span>
                  <span className={`admin-chip${user.role === 'admin' ? ' is-warn' : ''}`}>{user.role === 'admin' ? adminLabel : learnerLabel}</span>
                  <span className="admin-chip">{vi ? 'Cấp' : 'Level'} {user.level}</span>
                  <span className="admin-chip is-xp">{formatCompact(user.xp)} XP</span>
                  <span className="admin-chip is-xp">{formatCompact(user.coins)} RC</span>
                  <span className="admin-chip">{vi ? `Chuỗi ${user.streak} ngày` : `${user.streak}-day streak`}</span>
                  <span className="admin-chip">{formatCompact(user.race_points)} RP</span>
                  <span className="admin-chip">{user.provider_count} {vi ? 'liên kết MXH' : 'social links'}</span>
                </div>
                <div className="admin-user-meta">
                  <span>{vi ? `${user.lessons_completed} bài xong · ${user.videos_completed} video xong`
                    : `${user.lessons_completed} lessons · ${user.videos_completed} videos completed`}</span>
                  <span>{vi ? 'Tham gia' : 'Joined'} {formatDate(user.created_at, lang)} · {vi ? 'Hoạt động cuối' : 'Last active'} {formatDate(user.last_activity_at, lang)}</span>
                </div>
              </div>
              <div className="admin-row-actions">
                <button type="button" className="admin-btn is-quiet" onClick={() => setInventoryUser(user)}
                  aria-label={`${inventoryLabel} · ${user.name}`}>
                  <Package size={16} /> {inventoryLabel}
                </button>
                <button
                  type="button"
                  className="admin-icon-btn"
                  onClick={() => {
                    setFormError(null)
                    setDraft(draftFrom(user))
                  }}
                  aria-label={`${progressionLabel} · ${user.name}`}
                  title={progressionLabel}
                >
                  <PencilSimple size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </AdminAsyncState>
      {total > PAGE_SIZE && (
        <div className="admin-users-pagination" aria-label={vi ? 'Trang tài khoản' : 'Account pages'}>
          <button type="button" className="admin-btn is-quiet" disabled={loading || page === 0}
            onClick={() => { setLoading(true); setPage((current) => current - 1) }}>
            {vi ? 'Trang trước' : 'Previous'}
          </button>
          <span aria-live="polite">{page + 1} / {Math.ceil(total / PAGE_SIZE)}</span>
          <button type="button" className="admin-btn is-quiet" disabled={loading || (page + 1) * PAGE_SIZE >= total}
            onClick={() => { setLoading(true); setPage((current) => current + 1) }}>
            {vi ? 'Trang sau' : 'Next'}
          </button>
        </div>
      )}

      {inventoryUser && (
        <AdminUserInventoryDialog key={inventoryUser.id} user={inventoryUser}
          onClose={() => setInventoryUser(null)}
          onChanged={() => { if (inventoryUser.id === signedIn?.id) refreshWallet() }} />
      )}

      <AdminDialog
        open={draft !== null}
        title={progressionLabel}
        busy={saving}
        onClose={() => setDraft(null)}
        footer={(
          <div className="admin-dialog-actions">
            <button type="button" className="video-ghost-btn" onClick={() => setDraft(null)} disabled={saving}>
              <span>{t.cancel}</span>
            </button>
            <button type="submit" form="admin-user-form" className="video-primary-btn" disabled={saving}>
              {saving ? <span className="video-spinner is-small" aria-hidden="true" /> : <UsersThree size={16} weight="fill" />}
              <span>{t.save}</span>
            </button>
          </div>
        )}
      >
        {draft && (
          <form id="admin-user-form" className="admin-form" onSubmit={(event) => void handleSubmit(event)}>
            <div className="admin-user-summary">
              <strong>{draft.original.name}</strong>
              <span>{draft.original.email}</span>
            </div>

            <div className="admin-section">
              <h4 className="admin-section-title">{vi ? 'Tiến độ' : 'Progress'}</h4>
              <div className="admin-field-row">
                <label className="admin-field">
                  <span>{vi ? 'Kinh nghiệm (XP)' : 'Experience (XP)'}</span>
                  <input
                    type="number"
                    min={0}
                    max={100_000_000}
                    required
                    step={1}
                    data-autofocus
                    value={draft.xp}
                    onChange={(event) => setDraft({ ...draft, xp: event.target.value })}
                    disabled={saving}
                  />
                </label>
                <label className="admin-field">
                  <span>Race Coin (RC)</span>
                  <input
                    type="number"
                    min={0}
                    max={100_000_000}
                    required
                    step={1}
                    value={draft.coins}
                    onChange={(event) => setDraft({ ...draft, coins: event.target.value })}
                    disabled={saving}
                  />
                </label>
              </div>
              <div className="admin-field-row">
                <label className="admin-field">
                  <span>{vi ? 'Chuỗi ngày học' : 'Study streak'}</span>
                  <input
                    type="number"
                    min={0}
                    max={36_500}
                    required
                    step={1}
                    value={draft.streak}
                    onChange={(event) => setDraft({ ...draft, streak: event.target.value })}
                    disabled={saving}
                  />
                  <small className="admin-field-hint">{vi ? 'Nhập 0 để xóa chuỗi. Chuỗi dương sẽ tính từ hôm nay.'
                    : 'Enter 0 to clear the streak. A positive streak starts counting from today.'}</small>
                </label>
                <label className="admin-field">
                  <span>{vi ? 'Điểm đua mùa này (RP)' : 'Season race points (RP)'}</span>
                  <input
                    type="number"
                    min={0}
                    max={10_000_000}
                    required
                    step={1}
                    value={draft.racePoints}
                    onChange={(event) => setDraft({ ...draft, racePoints: event.target.value })}
                    disabled={saving}
                  />
                </label>
              </div>
            </div>

            <div className="admin-section">
              <h4 className="admin-section-title">{vi ? 'Vai trò' : 'Role'}</h4>
              <label className="admin-field">
                <span>{vi ? 'Quyền tài khoản' : 'Account role'}</span>
                <select
                  value={draft.role}
                  onChange={(event) => setDraft({ ...draft, role: event.target.value as AdminManagedRole })}
                  disabled={saving || draft.original.id === signedIn?.id}
                >
                  <option value="learner">{learnerLabel}</option>
                  <option value="admin">{adminLabel}</option>
                </select>
                {draft.original.id === signedIn?.id && <small className="admin-field-hint">
                  {vi ? 'Đây là tài khoản quản trị đang đăng nhập.' : 'This is the signed-in administrator account.'}
                </small>}
              </label>
            </div>

            {formError && <p className="video-import-error" role="alert">{formError}</p>}
          </form>
        )}
      </AdminDialog>
    </section>
  )
}
