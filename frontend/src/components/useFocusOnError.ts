'use client'

import { useEffect } from 'react'

/**
 * After a form action fails, moves focus to the field the error is about (its
 * aria-describedby points at the message, so screen readers read it), or to
 * the element with `formErrorId` (give it tabIndex={-1}) for an error that
 * isn't about one field. Needed because the submit button is disabled while
 * the action runs, which drops focus onto <body>.
 */
export function useFocusOnError(
  /** The action's result. Runs again for each new one. */
  state: unknown,
  error: { field?: string; message: string } | string | undefined,
  formErrorId: string,
  /** Maps a field to its input's id. */
  fieldId: (field: string) => string = (field) => field,
) {
  useEffect(() => {
    if (!error) return
    const field = typeof error === 'string' ? undefined : error.field
    document.getElementById(field ? fieldId(field) : formErrorId)?.focus()
    // fieldId is a stable mapping; only a new result should move focus
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])
}
