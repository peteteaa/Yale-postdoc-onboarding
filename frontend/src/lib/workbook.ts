import type { SupabaseClient } from '@supabase/supabase-js'

import type {
  Answer,
  SectionStatus,
  WorkbookAnswers,
  WorkbookSection,
} from '#/data/workbook'
import {
  SECTIONS_WITH_QUESTIONS,
  sectionStatus,
  statusFromAnswers,
} from '#/data/workbook'
import { createClient } from '#/lib/supabase/server'

/** A row of the `workbook_answers` table, without the user and timestamp. */
type AnswerRow = { section_id: string; prompt_id: string; answer: Answer }

/** A row of the `workbook_progress` table, without the user and timestamp. */
type StatusRow = { section_id: string; status: SectionStatus }

/**
 * The signed-in person's id and saved answers. `error` is set when they can't
 * be read (for example, before the migration has been run).
 */
export async function getAnswers(): Promise<{
  userId: string | null
  /** Signed in with "Continue as guest". */
  guest: boolean
  answers: WorkbookAnswers
  error: string | null
}> {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const userId = auth?.claims?.sub
  if (!userId) {
    return { userId: null, guest: false, answers: {}, error: 'Not signed in' }
  }
  const guest = auth.claims.is_anonymous === true

  // Row-level security already limits this to their own answers. Filtering by
  // user too keeps it that way if staff are ever allowed to read answers.
  const { data, error } = await supabase
    .from('workbook_answers')
    .select('section_id, prompt_id, answer')
    .eq('user_id', userId)
    .overrideTypes<AnswerRow[], { merge: false }>()

  if (error) {
    console.error('Loading workbook answers failed:', error)
    return { userId, guest, answers: {}, error: error.message }
  }
  const answers: WorkbookAnswers = {}
  for (const row of data) {
    answers[row.section_id] = {
      ...answers[row.section_id],
      [row.prompt_id]: row.answer,
    }
  }
  return { userId, guest, answers, error: null }
}

/*
 * Section statuses are saved separately from the answers, in the
 * `workbook_progress` table, because OPA staff can see them but not the
 * answers. Saving them never fails the workbook: if it doesn't work, OPA just
 * sees an older status until the next save.
 */

/**
 * Saves a section's status, worked out from the answers saved for it. Call it
 * after saving the section's answers. Not for guests.
 */
export async function saveSectionStatus(
  supabase: SupabaseClient,
  userId: string,
  section: WorkbookSection,
) {
  const { data, error } = await supabase
    .from('workbook_answers')
    .select('prompt_id, answer')
    .eq('user_id', userId)
    .eq('section_id', section.id)
    .overrideTypes<Omit<AnswerRow, 'section_id'>[], { merge: false }>()
  if (error) {
    console.error('Loading answers for the section status failed:', error)
    return
  }
  const status = sectionStatus(
    section,
    Object.fromEntries(data.map((row) => [row.prompt_id, row.answer])),
  )
  // A section with nothing to answer has no status.
  if (!status) return
  const { error: saveError } = await supabase
    .from('workbook_progress')
    .upsert({ user_id: userId, section_id: section.id, status })
  if (saveError) console.error('Saving the section status failed:', saveError)
}

/**
 * Saves any section statuses that are missing or out of date: for answers
 * saved before statuses were, or after the rules for a section change. Not
 * for guests.
 */
export async function syncWorkbookStatus(
  userId: string,
  answers: WorkbookAnswers,
) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workbook_progress')
    .select('section_id, status')
    .eq('user_id', userId)
    .overrideTypes<StatusRow[], { merge: false }>()
  if (error) {
    console.error('Loading section statuses failed:', error)
    return
  }
  const saved = new Map(data.map((row) => [row.section_id, row.status]))
  const status = statusFromAnswers(answers)
  const changed = SECTIONS_WITH_QUESTIONS.flatMap(({ section }) => {
    const current = status[section.id]
    // No row means not started.
    return current && current !== (saved.get(section.id) ?? 'not-started')
      ? [{ user_id: userId, section_id: section.id, status: current }]
      : []
  })
  if (changed.length === 0) return
  const { error: saveError } = await supabase
    .from('workbook_progress')
    .upsert(changed)
  if (saveError) console.error('Saving section statuses failed:', saveError)
}
