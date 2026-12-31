import { useState, type ReactNode } from 'react'
import Dialog from './Dialog'

type Props = { title: string; action: string; onConfirm: () => Promise<unknown>; onClose: () => void; children: ReactNode }

/** Asks before something is removed. */
export default function Confirm({ title, action, onConfirm, onClose, children }: Props) {
  const [busy, setBusy] = useState(false)

  async function confirm() {
    setBusy(true)
    await onConfirm()
    onClose()
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <p>{children}</p>
      <div className="eh-actions eh-end">
        <button type="button" className="eh-quiet" onClick={onClose}>Cancel</button>
        <button type="button" className="eh-danger" disabled={busy} onClick={confirm}>{action}</button>
      </div>
    </Dialog>
  )
}
