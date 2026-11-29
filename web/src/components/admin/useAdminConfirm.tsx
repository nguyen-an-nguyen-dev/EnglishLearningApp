import { useState } from 'react'
import { useI18n } from '../../i18n'
import { AdminDialog } from './AdminDialog'

export function useAdminConfirm() {
  const { t } = useI18n()
  const [pending, setPending] = useState<{
    message: string
    label: string
    resolve: (confirmed: boolean) => void
  } | null>(null)

  function confirm(message: string, label = t.adminDelete): Promise<boolean> {
    return new Promise((resolve) => setPending({ message, label, resolve }))
  }

  function finish(confirmed: boolean) {
    if (!pending) return
    pending.resolve(confirmed)
    setPending(null)
  }

  const confirmation = (
    <AdminDialog open={pending !== null} title={pending?.label ?? t.adminDelete} onClose={() => finish(false)}
      footer={(
        <div className="admin-dialog-actions">
          <button type="button" className="video-ghost-btn" onClick={() => finish(false)}>{t.cancel}</button>
          <button type="button" className="admin-btn is-danger" onClick={() => finish(true)}>{pending?.label}</button>
        </div>
      )}>
      <p className="admin-confirm-message" tabIndex={-1} data-autofocus>{pending?.message}</p>
    </AdminDialog>
  )

  return { confirm, confirmation }
}
