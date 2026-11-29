import Link from 'next/link'

import { PRIMARY_BUTTON } from '#/components/Form'

/**
 * Shown on Home and the Checklist page instead of the checklist when there's
 * no start date to count due dates from: OPA staff who haven't added
 * appointment details, or a postdoc whose details couldn't be loaded.
 */
export function ChecklistUnavailable({
  heading,
  reason,
}: {
  heading: string
  reason: 'staff' | 'load-failed'
}) {
  return (
    <main className="mx-auto max-w-page px-4 pt-6 pb-12 md:px-10 md:pt-10 md:pb-18">
      <div className="max-w-195">
        <h1 className="mb-2.5 text-h1 text-yale-blue">{heading}</h1>
        {reason === 'load-failed' ? (
          <p role="alert" className="max-w-[65ch] text-lede text-late">
            Couldn’t load your checklist. Reload the page to try again.
          </p>
        ) : (
          <>
            <p className="mb-5 max-w-[65ch] text-lede text-ink-2">
              Postdocs see their own checklist and first-year plan here, with
              due dates counted from their start date. OPA staff accounts don’t
              have a start date, so there’s nothing to show.
            </p>
            <Link
              href="/admin/overview"
              className={`${PRIMARY_BUTTON} no-underline`}
            >
              Go to admin pages
            </Link>
          </>
        )}
      </div>
    </main>
  )
}
