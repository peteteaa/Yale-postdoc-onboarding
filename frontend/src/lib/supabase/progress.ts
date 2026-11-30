import type { SupabaseClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import { cache } from 'react'

import type { Visa } from '#/data/checklist'
import type {
  CompletionOverview,
  PostdocDetail,
  Profile,
} from '#/data/postdocs'
import type { SectionStatus, WorkbookStatus } from '#/data/workbook'
import { isAdmin } from '#/lib/auth'
import { dateInNewHaven } from '#/lib/dates'
import { PREVIEW_PROFILE } from '#/lib/profile'
import type { ProfileForm } from '#/lib/profile'
import { createClient } from '#/lib/supabase/server'

// Reading the `profiles`, `checklist_progress` and `workbook_progress` tables
// (supabase/migrations).
// Row-level security decides what each person sees: their own rows, or
// everyone's for admins.

/** A row of the `profiles` table with its checked-off tasks. */
type ProfileRow = {
  user_id: string
  full_name: string
  net_id: string
  department: string
  start_date: string
  visa: Visa
  last_active_at: string
  checklist_progress: { task_id: string }[]
}

const COLUMNS =
  'user_id, full_name, net_id, department, start_date, visa, last_active_at, checklist_progress(task_id)'

function profileFromRow(row: ProfileRow): Profile {
  return {
    fullName: row.full_name,
    netId: row.net_id,
    department: row.department,
    start: row.start_date,
    visa: row.visa,
  }
}

/** The columns to write for a checked, valid appointment form. */
export function toProfileRow(form: ProfileForm) {
  return {
    full_name: form.fullName,
    net_id: form.netId,
    department: form.department,
    start_date: form.start,
    visa: form.visa as Visa,
  }
}

/**
 * The signed-in postdoc's own profile (null if they haven't saved one) and the
 * ids of their checked-off tasks. null if it couldn't be loaded.
 */
export async function getMyProgress(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ profile: Profile | null; done: string[] } | null> {
  // Admins can read everyone's profiles, so ask for this user's.
  const { data, error } = await supabase
    .from('profiles')
    .select(COLUMNS)
    .eq('user_id', userId)
    .maybeSingle<ProfileRow>()
  if (error) {
    console.error('Couldn’t load the postdoc’s progress:', error.message)
    return null
  }
  if (!data) return { profile: null, done: [] }
  return {
    profile: profileFromRow(data),
    done: data.checklist_progress.map((task) => task.task_id),
  }
}

/** What Home and the Checklist need about the signed-in person's checklist. */
export type MyChecklist = Pick<Profile, 'start' | 'visa'> & {
  /** Ids of the checked-off tasks. */
  done: string[]
  /** Why checking tasks off won't be saved. null when it will be. */
  unsaved: 'guest' | null
}

/**
 * Their checklist, or why there isn't one to show. Due dates count from the
 * start date, so without one the pages say why instead of making one up.
 */
export type MyChecklistResult =
  | { kind: 'ready'; checklist: MyChecklist }
  /** OPA staff who haven't added appointment details. */
  | { kind: 'staff' }
  /** Their profile couldn't be loaded. */
  | { kind: 'load-failed' }

/**
 * The signed-in person's checklist, for Home and the Checklist page. Sends
 * postdocs who haven't added their appointment yet to Settings first. Guests
 * get PREVIEW_PROFILE, and nothing they check off is saved.
 */
export async function loadMyChecklist(): Promise<MyChecklistResult> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  // proxy.ts sends signed-out visitors to /login, so no claims means a guest
  // whose session is gone. Treat them the same.
  if (!claims || claims.is_anonymous === true) {
    return {
      kind: 'ready',
      checklist: { ...PREVIEW_PROFILE, done: [], unsaved: 'guest' },
    }
  }

  const progress = await getMyProgress(supabase, claims.sub)
  if (!progress) return { kind: 'load-failed' }
  const { profile, done } = progress
  if (profile) {
    return {
      kind: 'ready',
      checklist: {
        start: profile.start,
        visa: profile.visa,
        done,
        unsaved: null,
      },
    }
  }
  if (!(await isAdmin(supabase))) redirect('/settings?setup=1')
  return { kind: 'staff' }
}

/** A row of public.list_accounts(). */
type AccountRow = {
  user_id: string
  email: string
  full_name: string
  is_admin: boolean
  last_sign_in_at: string
}

/** A row of the `workbook_progress` table. */
type WorkbookProgressRow = {
  user_id: string
  section_id: string
  status: SectionStatus
}

/**
 * For the admin Completion overview: every postdoc with a profile and their
 * checked-off tasks and workbook status, by name, and everyone else who has
 * signed up apart from OPA staff. null if the postdocs couldn't be loaded.
 */
export async function loadCompletionOverview(): Promise<CompletionOverview | null> {
  const supabase = await createClient()
  const [profiles, accounts, progress] = await Promise.all([
    supabase
      .from('profiles')
      .select(COLUMNS)
      .order('full_name')
      .overrideTypes<ProfileRow[], { merge: false }>(),
    supabase.rpc('list_accounts'),
    supabase
      .from('workbook_progress')
      .select('user_id, section_id, status')
      .overrideTypes<WorkbookProgressRow[], { merge: false }>(),
  ])
  if (profiles.error) {
    console.error('Couldn’t load postdoc progress:', profiles.error.message)
    return null
  }
  // Without the accounts, still show the postdocs, just without emails.
  if (accounts.error) {
    console.error('Couldn’t load accounts:', accounts.error.message)
  }

  // Without the workbook statuses, still show everything else.
  if (progress.error) {
    console.error('Couldn’t load workbook progress:', progress.error.message)
  }

  const accountRows = (accounts.error ? [] : accounts.data) as AccountRow[]
  const statuses = new Map<string, WorkbookStatus>()
  for (const row of progress.data ?? []) {
    statuses.set(row.user_id, {
      ...statuses.get(row.user_id),
      [row.section_id]: row.status,
    })
  }
  // No rows means they haven't started.
  const workbookOf = (userId: string) =>
    progress.error ? null : (statuses.get(userId) ?? {})

  const emails = new Map(
    accountRows.map((account) => [account.user_id, account.email]),
  )
  const postdocs = profiles.data.map((row) => ({
    ...profileFromRow(row),
    userId: row.user_id,
    email: emails.get(row.user_id) ?? '',
    done: row.checklist_progress.map((task) => task.task_id),
    workbook: workbookOf(row.user_id),
    lastActive: dateInNewHaven(new Date(row.last_active_at)),
  }))
  const withProfile = new Set(postdocs.map((postdoc) => postdoc.userId))
  const newAccounts = accounts.error
    ? null
    : accountRows
        .filter(
          (account) => !account.is_admin && !withProfile.has(account.user_id),
        )
        .map((account) => ({
          userId: account.user_id,
          email: account.email,
          fullName: account.full_name,
          workbook: workbookOf(account.user_id),
          lastActive: dateInNewHaven(new Date(account.last_sign_in_at)),
        }))
  return { postdocs, newAccounts }
}

/**
 * One person's page in the admin overview: their appointment details,
 * checked-off tasks and workbook status. 'not-found' if the overview wouldn't
 * list them (no such account, a guest, or they never signed in). null if it
 * couldn't be loaded.
 *
 * Cached for the request, so the page title and the page share one load.
 */
export const loadPostdocDetail = cache(async function loadPostdocDetail(
  userId: string,
): Promise<PostdocDetail | 'not-found' | null> {
  const supabase = await createClient()
  const [profile, accounts, progress] = await Promise.all([
    supabase
      .from('profiles')
      .select(COLUMNS)
      .eq('user_id', userId)
      .maybeSingle<ProfileRow>(),
    supabase.rpc('list_accounts'),
    supabase
      .from('workbook_progress')
      .select('user_id, section_id, status')
      .eq('user_id', userId)
      .overrideTypes<WorkbookProgressRow[], { merge: false }>(),
  ])
  if (profile.error) {
    console.error('Couldn’t load the postdoc:', profile.error.message)
    return null
  }
  if (accounts.error) {
    console.error('Couldn’t load accounts:', accounts.error.message)
  }
  if (progress.error) {
    console.error('Couldn’t load workbook progress:', progress.error.message)
  }

  const account = accounts.error
    ? undefined
    : (accounts.data as AccountRow[]).find((row) => row.user_id === userId)
  if (!profile.data && !account) return accounts.error ? null : 'not-found'

  const lastActive = profile.data
    ? profile.data.last_active_at
    : account?.last_sign_in_at
  return {
    userId,
    email: account?.email ?? '',
    accountName: account?.full_name ?? '',
    profile: profile.data ? profileFromRow(profile.data) : null,
    done: profile.data?.checklist_progress.map((task) => task.task_id) ?? [],
    workbook: progress.error
      ? null
      : Object.fromEntries(
          progress.data.map((row) => [row.section_id, row.status]),
        ),
    lastActive: lastActive ? dateInNewHaven(new Date(lastActive)) : '',
  }
})

/** The signed-in person's own profile, for Settings. */
export type OwnProfile =
  | { kind: 'guest' }
  | { kind: 'load-failed' }
  /** profile is null until they save one. */
  | { kind: 'loaded'; profile: Profile | null }

export async function loadOwnProfile(): Promise<OwnProfile> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims || claims.is_anonymous === true) return { kind: 'guest' }
  const progress = await getMyProgress(supabase, claims.sub)
  if (!progress) return { kind: 'load-failed' }
  return { kind: 'loaded', profile: progress.profile }
}
