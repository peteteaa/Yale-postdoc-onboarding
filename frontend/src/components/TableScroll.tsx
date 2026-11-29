import type { ReactNode } from 'react'

/**
 * The box around a wide table. On narrow screens the table scrolls sideways,
 * so the box takes keyboard focus (the arrow keys then scroll it) and has a
 * name for screen readers. WCAG 2.1.1 Keyboard.
 */
export function TableScroll({
  label,
  children,
}: {
  /** Usually the same as the table's caption. */
  label: string
  children: ReactNode
}) {
  return (
    <div
      // A named group, not a region: the section around it is the landmark
      role="group"
      aria-label={label}
      tabIndex={0}
      // relative: screen-reader-only text in far-right cells is positioned
      // absolutely, and would otherwise widen the whole page (WCAG 1.4.10).
      className="relative overflow-x-auto rounded border border-card-line"
    >
      {children}
    </div>
  )
}
