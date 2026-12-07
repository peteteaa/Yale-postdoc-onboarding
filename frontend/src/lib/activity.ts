import { addMonths, daysBetween, parseDate } from '#/lib/dates'

/** How long someone can go without being active before they count as inactive. */
export const INACTIVE_AFTER_MONTHS = 1

/**
 * The rule for inactive postdocs: inactive once a month has passed since they
 * were last active, the "Last active" date on the Completion overview ('YYYY-MM-DD').
 * Returns the day they became inactive, or null if they're still active on
 * `today`. It's worked out each time, never stored, so someone becomes active
 * again as soon as they do something. A month from Jan 31 is Mar 3 (or Mar 2
 * in a leap year), which is how `addMonths` rolls over.
 */
export function inactiveSince(lastActive: string, today: Date): Date | null {
  const inactive = addMonths(parseDate(lastActive), INACTIVE_AFTER_MONTHS)
  return daysBetween(inactive, today) >= 0 ? inactive : null
}
