import type { ReactNode } from 'react'

type PillVariant =
  | 'default'
  | 'required'
  | 'now'
  | 'overdue'
  | 'due-soon'
  | 'published'
  | 'draft'

const VARIANT_CLASSES: Record<PillVariant, string> = {
  default: 'border-line bg-paper text-ink-2',
  required: 'border-yale-blue bg-paper text-yale-blue',
  now: 'border-yale-blue bg-tint text-tint-ink',
  overdue: 'border-late bg-late text-paper',
  'due-soon': 'border-soon bg-soon text-ink',
  published: 'border-ok bg-paper text-ok',
  draft: 'border-dashed border-ink-2 bg-paper text-ink-2',
}

/** Short status or category tag, from the Figma "Pill" component. */
export function Pill({
  variant = 'default',
  children,
}: {
  variant?: PillVariant
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.25 py-1.25 text-label leading-none font-semibold tracking-wide whitespace-nowrap ${VARIANT_CLASSES[variant]}`}
    >
      {children}
    </span>
  )
}
