// Postdoc progress shown to OPA staff. Completion status only: workbook
// answers and IDPs are private to the postdoc and never appear here. Staff can
// change appointment details (Profile) but not progress.
// Stored in the Supabase `profiles`, `checklist_progress` and
// `workbook_progress` tables, plus accounts from public.list_accounts() (see
// supabase/migrations).

import type { Visa } from '#/data/checklist'
import type { WorkbookStatus } from '#/data/workbook'

/**
 * A postdoc's appointment details, which they enter in Settings. OPA staff can
 * also add or change them from the postdoc's page in the overview.
 */
export type Profile = {
  fullName: string
  /** '' until they have one. */
  netId: string
  department: string
  /** Appointment start date, 'YYYY-MM-DD'. Due dates count from this. */
  start: string
  visa: Visa
}

/** One postdoc on the admin Completion overview. */
export type PostdocProgress = Profile & {
  userId: string
  /** '' if it couldn't be loaded. */
  email: string
  /** Ids of the checklist tasks they've checked off. */
  done: string[]
  /** null if it couldn't be loaded. */
  workbook: WorkbookStatus | null
  /** 'YYYY-MM-DD', in New Haven: when they last saved their profile or workbook answers, or checked or unchecked a task. */
  lastActive: string
}

/**
 * Someone on the admin Completion overview who has signed up but hasn't added
 * their appointment details in Settings yet, so there's no checklist to show.
 */
export type NewAccount = {
  userId: string
  email: string
  /** The name they gave when they created their account, or ''. */
  fullName: string
  /** They can use the workbook before adding their details. null if it couldn't be loaded. */
  workbook: WorkbookStatus | null
  /** 'YYYY-MM-DD', in New Haven: when they last signed in. */
  lastActive: string
}

/** Everyone on the admin Completion overview. */
export type CompletionOverview = {
  postdocs: PostdocProgress[]
  /** null if they couldn't be loaded. The postdocs can still be shown. */
  newAccounts: NewAccount[] | null
}

/** One person's page in the admin Completion overview: /admin/overview/[userId]. */
export type PostdocDetail = {
  userId: string
  /** '' if it couldn't be loaded. */
  email: string
  /** The name they gave when they created their account, or ''. */
  accountName: string
  /** null until they, or OPA staff, add appointment details. */
  profile: Profile | null
  /** Ids of the checklist tasks they've checked off. */
  done: string[]
  /** null if it couldn't be loaded. */
  workbook: WorkbookStatus | null
  /** 'YYYY-MM-DD', in New Haven, as on the overview. '' if it's unknown. */
  lastActive: string
}
