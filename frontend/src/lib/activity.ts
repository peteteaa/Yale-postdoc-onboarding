import { addMonths, daysBetween, parseDate } from '#/lib/dates'

/** How long someone can go before they count as inactive. */
export const INACTIVE_AFTER_MONTHS = 12

/**
 * The rule for inactive postdocs. Someone with appointment details becomes
 * inactive one year after their start date; someone without them, one year
 * after they last signed in. Pass that date ('YYYY-MM-DD') as `since`. Returns
 * the day they became inactive, or null if they're still active on `today`.
 * It's worked out each time, never stored. A Feb 29 start counts as Mar 1 in
 * a year with no Feb 29, which is how `addMonths` rolls over.
 */
export function inactiveSince(since: string, today: Date): Date | null {
  const inactive = addMonths(parseDate(since), INACTIVE_AFTER_MONTHS)
  return daysBetween(inactive, today) >= 0 ? inactive : null
}
