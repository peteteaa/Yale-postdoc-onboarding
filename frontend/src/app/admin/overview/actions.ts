'use server'

import { revalidatePath } from 'next/cache'

import type { ProfileActionResult } from '#/app/settings/profile-actions'
import { isAdmin } from '#/lib/auth'
import { isUuid } from '#/lib/ids'
import { cleanProfileForm, validateProfile } from '#/lib/profile'
import { toProfileRow } from '#/lib/supabase/progress'
import { createClient } from '#/lib/supabase/server'

const GONE = 'That account no longer exists. Reload the page.'

/**
 * A postdoc's page in the admin overview: add or change their appointment
 * details.
 *
 * Server Actions can be called directly with any arguments, so this checks
 * everything again. Row-level security is the check that counts: only admins
 * can write someone else's profile (supabase/migrations).
 */
export async function saveProfileFor(
  userId: unknown,
  input: unknown,
): Promise<ProfileActionResult> {
  if (!(await isAdmin())) {
    return {
      ok: false,
      message: 'Only OPA staff can change someone else’s details.',
    }
  }
  if (!isUuid(userId)) return { ok: false, message: GONE }

  const form = cleanProfileForm(input)
  const errors = validateProfile(form)
  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const supabase = await createClient()
  // Only people the overview lists: not guests, deleted accounts or emails
  // that never signed in.
  const { data: accounts, error: accountsError } =
    await supabase.rpc('list_accounts')
  if (accountsError) {
    console.error('Couldn’t load accounts:', accountsError.message)
    return { ok: false, message: 'Couldn’t save their details. Try again.' }
  }
  const exists = (accounts as { user_id: string }[]).some(
    (account) => account.user_id === userId,
  )
  if (!exists) return { ok: false, message: GONE }

  const { error } = await supabase
    .from('profiles')
    .upsert({ user_id: userId, ...toProfileRow(form) })
  if (error) {
    console.error('Couldn’t save the postdoc’s profile:', error.message)
    return { ok: false, message: 'Couldn’t save their details. Try again.' }
  }

  // Their page and the overview. Their own pages load per request.
  revalidatePath('/admin', 'layout')
  return { ok: true }
}

export type DeleteActionResult = { ok: true } | { ok: false; message: string }

// The error codes public.delete_account() raises (supabase/migrations).
const DELETE_MESSAGES: Record<string, string> = {
  YA001: 'Only OPA staff can delete accounts.',
  YA003: GONE,
  YA005: 'You can’t delete your own account.',
  YA006: 'They’re an admin. Remove their admin access first.',
}

/**
 * Deletes a postdoc's account and everything the app keeps about them.
 *
 * Whether it's allowed is decided again by public.delete_account() in the
 * database, which is the check that counts: Server Actions can be called
 * directly, with any arguments.
 */
export async function deletePostdoc(
  userId: unknown,
): Promise<DeleteActionResult> {
  if (!(await isAdmin())) return { ok: false, message: DELETE_MESSAGES.YA001 }
  if (!isUuid(userId)) return { ok: false, message: GONE }

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_account', { target: userId })
  if (error) {
    const message = DELETE_MESSAGES[error.code]
    if (!message) console.error('Couldn’t delete the account:', error.message)
    return {
      ok: false,
      message: message ?? 'Couldn’t delete this account. Try again.',
    }
  }

  // Only the overview: revalidating the page this is called from re-renders
  // it straight away, and with the account gone that would replace the
  // "Account deleted" message with a 404.
  revalidatePath('/admin/overview')
  return { ok: true }
}
