import { createClient } from '#/lib/supabase/server'

/**
 * The Postdoc Orientation dates OPA staff have listed, as 'YYYY-MM-DD',
 * soonest first. `error` is set when they can't be read (for example, before
 * the migration has been run), and the list is empty.
 */
export async function getOrientationSessions(): Promise<{
  sessions: string[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('orientation_sessions')
    .select('date')
    .order('date')
    .overrideTypes<{ date: string }[], { merge: false }>()
  if (error) {
    console.error('Loading orientation sessions failed:', error)
    return { sessions: [], error: error.message }
  }
  return { sessions: data.map((row) => row.date), error: null }
}

/**
 * The session a postdoc who starts on `start` goes to: the first one on or
 * after their start date, or null if OPA hasn't listed it yet. Both are
 * 'YYYY-MM-DD', which sorts in date order.
 */
export function orientationFor(
  start: string,
  sessions: string[],
): string | null {
  return sessions.find((session) => session >= start) ?? null
}

/** Whether `value` is a real calendar date, as 'YYYY-MM-DD', from 2000 to 2099. */
export function isSessionDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(value))
    return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}
