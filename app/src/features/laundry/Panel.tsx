import { ReactNode } from "react"

export function Panel({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <section className="laundry-panel" aria-label={title}>
      <button
        type="button"
        className="btn btn-default btn-sm laundry-close"
        onClick={onClose}
      >
        Lukk
      </button>
      <h4>{title}</h4>
      {children}
    </section>
  )
}
