import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

type Props = { title: string; onClose: () => void; className?: string; children: ReactNode }

/** A window on top of the page. The browser's own dialog handles Escape and keeps the focus inside. */
export default function Dialog({ title, onClose, className = '', children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`eh-dialog ${className}`}
      aria-labelledby={id}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => event.target === ref.current && onClose()} // a click outside the box
    >
      <div className="eh-dialog-box">
        <div className="eh-card-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="eh-icon" aria-label="Close" onClick={onClose}><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
