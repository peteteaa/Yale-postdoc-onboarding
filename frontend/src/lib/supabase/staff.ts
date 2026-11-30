import { createClient } from '#/lib/supabase/server'

// The accounts on the admin Staff page, from public.list_accounts() (see
// supabase/migrations). It returns nothing unless the caller is an admin.

/** Someone who could be made an admin, or already is one. */
export type StaffAccount = {
  userId: string
  email: string
  /** The name they gave when they created their account, or ''. */
  fullName: string
  isAdmin: boolean
}

/** A row of public.list_accounts(). */
type AccountRow = {
  user_id: string
  email: string
  full_name: string
  is_admin: boolean
}

/**
 * Every signed-up account (not guests) and the signed-in admin's own id, so
 * the page can mark "You". null if they couldn't be loaded.
 */
export async function listStaffAccounts(): Promise<{
  accounts: StaffAccount[]
  me: string
} | null> {
  const supabase = await createClient()
  const [{ data: claims }, { data, error }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.rpc('list_accounts'),
  ])
  if (error) {
    console.error('Couldn’t load accounts:', error.message)
    return null
  }
  const accounts = (data as AccountRow[]).map((row) => ({
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    isAdmin: row.is_admin,
  }))
  return { accounts, me: claims?.claims?.sub ?? '' }
}
