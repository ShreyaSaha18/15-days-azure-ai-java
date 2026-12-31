import type { ReactNode } from 'react'

type Props = { title?: string; note?: ReactNode; action?: ReactNode; className?: string; children: ReactNode }

export function Card({ title, note, action, className = '', children }: Props) {
  return (
    <section className={`eh-card ${className}`}>
      {(title || action) && (
        <div className="eh-card-head">
          <div>
            {title && <h2>{title}</h2>}
            {note && <p className="eh-soft">{note}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function PageHead({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="eh-page-head">
      <div>
        <h1>{title}</h1>
        {note && <p className="eh-soft">{note}</p>}
      </div>
      {children && <div className="eh-actions">{children}</div>}
    </div>
  )
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="eh-empty">
      <p>{children}</p>
      {action}
    </div>
  )
}
