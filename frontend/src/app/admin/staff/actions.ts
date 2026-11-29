'use server'

import { revalidatePath } from 'next/cache'

import { isAdmin } from '#/lib/auth'
import { createClient } from '#/lib/supabase/server'

export type StaffActionResult = { ok: true } | { ok: false; message: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The error codes public.set_admin() raises (supabase/migrations).
const MESSAGES: Record<string, string> = {
  YA001: 'Only OPA staff can change who is an admin.',
  YA002: 'You can’t remove your own admin access. Ask another admin to.',
  YA003: 'That account no longer exists. Reload the page.',
  YA004: 'Guest accounts can’t be admins.',
}

/**
 * /admin/staff: make someone an admin, or remove their admin access.
 *
 * The browser only says who and which way. Whether it's allowed is decided by
 * the signed-in session here and again by public.set_admin() in the database,
 * which is the check that counts: Server Actions can be called directly, with
 * any arguments.
 */
export async function setAdmin(
  userId: unknown,
  makeAdmin: unknown,
): Promise<StaffActionResult> {
  if (!(await isAdmin())) return { ok: false, message: MESSAGES.YA001 }
  if (!(typeof userId === 'string' && UUID.test(userId))) {
    return { ok: false, message: MESSAGES.YA003 }
  }
  if (typeof makeAdmin !== 'boolean') {
    return { ok: false, message: 'Couldn’t change admin access. Try again.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('set_admin', {
    target: userId,
    make_admin: makeAdmin,
  })
  if (error) {
    const message = MESSAGES[error.code]
    if (!message) console.error('Couldn’t change admin access:', error.message)
    return {
      ok: false,
      message: message ?? 'Couldn’t change admin access. Try again.',
    }
  }

  // The Staff page and the Completion overview both depend on who's an admin.
  revalidatePath('/admin', 'layout')
  return { ok: true }
}
