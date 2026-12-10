'use server'

import { isAdmin } from '#/lib/auth'
import { isSessionDate } from '#/lib/orientation'
import { createClient } from '#/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type OrientationActionResult =
  { ok: true } | { ok: false; message: string }

const NOT_ADMIN: OrientationActionResult = {
  ok: false,
  message: 'Only OPA staff can change orientation dates.',
}

// The plans on the home page count from these dates.
function revalidate() {
  revalidatePath('/')
  revalidatePath('/admin/orientation')
}

/**
 * /admin/orientation: adds a session date. Checked here as well as by
 * row-level security: Server Actions can be called directly.
 */
export async function addOrientationSession(
  date: unknown,
): Promise<OrientationActionResult> {
  const supabase = await createClient()
  if (!(await isAdmin(supabase))) return NOT_ADMIN
  if (!isSessionDate(date)) {
    return { ok: false, message: 'Choose a date between 2000 and 2099.' }
  }

  const { error } = await supabase.from('orientation_sessions').insert({ date })
  // 23505: the date is already listed (someone else may have just added it).
  if (error?.code === '23505') {
    revalidate()
    return { ok: false, message: 'That date is already listed.' }
  }
  if (error) {
    console.error('Adding an orientation session failed:', error)
    return { ok: false, message: 'That date didn’t save. Try again.' }
  }

  revalidate()
  return { ok: true }
}

/** /admin/orientation: removes a session date. */
export async function removeOrientationSession(
  date: unknown,
): Promise<OrientationActionResult> {
  const supabase = await createClient()
  if (!(await isAdmin(supabase))) return NOT_ADMIN
  if (!isSessionDate(date)) {
    return { ok: false, message: 'Couldn’t remove that date. Try again.' }
  }

  const { data, error } = await supabase
    .from('orientation_sessions')
    .delete()
    .eq('date', date)
    .select('date')
  if (error) {
    console.error('Removing an orientation session failed:', error)
    return { ok: false, message: 'That date wasn’t removed. Try again.' }
  }

  revalidate()
  if (data.length === 0) {
    return { ok: false, message: 'Someone else already removed that date.' }
  }
  return { ok: true }
}
