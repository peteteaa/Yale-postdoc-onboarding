'use client'

import type { DeleteActionResult } from '#/app/admin/overview/actions'
import type { ProfileActionResult } from '#/app/settings/profile-actions'
import { BUSY } from '#/components/Form'
import { DueInfo } from '#/components/Checklist'
import { Pill } from '#/components/Pill'
import { ProfileForm } from '#/components/ProfileForm'
import type { Status } from '#/components/StatusIcon'
import { StatusIcon } from '#/components/StatusIcon'
import type { Visa } from '#/data/checklist'
import { PHASES, TASKS } from '#/data/checklist'
import type { PostdocDetail } from '#/data/postdocs'
import type { SectionStatus, WorkbookStatus } from '#/data/workbook'
import { MODULES, SECTIONS_WITH_QUESTIONS } from '#/data/workbook'
import { inactiveSince } from '#/lib/activity'
import { appliesTo, taskStatus } from '#/lib/checklist'
import { daysBetween, formatDate, parseDate } from '#/lib/dates'
import type { ProfileForm as ProfileFormValues } from '#/lib/profile'
import { BLANK_PROFILE_FORM } from '#/lib/profile'
import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'
import { flushSync } from 'react-dom'

const SECTION_STATUS: Record<SectionStatus, string> = {
  done: 'Done',
  'in-progress': 'In progress',
  'not-started': 'Not started',
}

/**
 * /admin/overview/[userId]: one postdoc's checklist task by task, their
 * workbook status by section, and their appointment details, which staff can
 * change. Workbook answers and IDPs stay private and aren't shown.
 */
export function AdminPostdoc({
  detail,
  today: todayIso,
  save,
  remove,
}: {
  detail: PostdocDetail
  /** 'YYYY-MM-DD' in New Haven. */
  today: string
  /** Saves this postdoc's appointment details. */
  save: (form: ProfileFormValues) => Promise<ProfileActionResult>
  /** Deletes this postdoc's account. */
  remove: () => Promise<DeleteActionResult>
}) {
  const [confirming, setConfirming] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The delete is on its way to Supabase.
  const [deleting, startDeleting] = useTransition()
  const deletedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (deleted) deletedRef.current?.focus()
  }, [deleted])

  const { profile } = detail
  const today = parseDate(todayIso)
  const name =
    profile?.fullName || detail.accountName || detail.email || 'Postdoc'
  // The same rule as the overview: a year after their start date, or after
  // their last sign-in if they have no appointment details.
  const since = profile?.start || detail.lastActive
  const inactive = since ? inactiveSince(since, today) : null
  const facts = [
    detail.email,
    profile?.netId && `NetID ${profile.netId}`,
    profile?.department,
    detail.lastActive && `Last active ${lastActive(detail.lastActive, today)}`,
  ].filter(Boolean)

  /** Closes the confirmation and puts focus back on the delete button. */
  const cancelDelete = () => {
    flushSync(() => setConfirming(false))
    document.getElementById('delete-postdoc')?.focus()
  }

  const confirmDelete = () => {
    setError(null)
    startDeleting(async () => {
      const result = await remove()
      if (result.ok) {
        setDeleted(true)
      } else {
        // The confirmation goes away, so put focus back on the button.
        flushSync(() => {
          setConfirming(false)
          setError(result.message)
        })
        document.getElementById('delete-postdoc')?.focus()
      }
    })
  }

  if (deleted) {
    return (
      <div ref={deletedRef} tabIndex={-1} className="outline-offset-4">
        <h1 className="mb-2.5 text-h1 text-yale-blue">Account deleted</h1>
        <p className="mb-4 text-lede text-ink-2">
          {name}’s account was deleted.
        </p>
        <p>
          <Link href="/admin/overview" className="font-semibold">
            <span aria-hidden="true">‹ </span>Completion overview
          </Link>
        </p>
      </div>
    )
  }

  return (
    <>
      <p className="mb-4 text-small">
        <Link href="/admin/overview" className="font-semibold">
          <span aria-hidden="true">‹ </span>Completion overview
        </Link>
      </p>
      <div className="mb-8 max-w-195">
        <h1 className="mb-2.5 text-h1 text-yale-blue">{name}</h1>
        <p className="text-lede text-ink-2">{facts.join(' · ')}</p>
        {inactive && (
          <p className="mt-3">
            <Pill>Inactive since {formatDate(inactive, true)}</Pill>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div>
          {profile ? (
            <ChecklistProgress
              start={profile.start}
              visa={profile.visa}
              done={detail.done}
              today={today}
            />
          ) : (
            <section aria-labelledby="checklist-h" className="mb-10">
              <h2 id="checklist-h" className="mb-3 text-h2">
                Checklist
              </h2>
              <p className="max-w-[65ch] rounded bg-wash px-4 py-3">
                No checklist yet. Due dates count from their start date, so it
                starts once they add their appointment details in Settings, or
                you <a href="#appointment">add them here</a>.
              </p>
            </section>
          )}
          <WorkbookProgress workbook={detail.workbook} />
        </div>

        <div className="self-start">
          <section
            id="appointment"
            aria-labelledby="appointment-h"
            className="self-start rounded border border-card-line bg-paper p-4.5 md:p-6"
          >
            <h2 id="appointment-h" className="mb-1.5 text-h3">
              Appointment details
            </h2>
            <p className="mb-5 text-small text-ink-2">
              {profile
                ? 'What they entered in Settings. Changes show up for them right away.'
                : 'They haven’t added these yet. Anything you add shows up for them in Settings, and they won’t be asked for it again.'}
            </p>
            <ProfileForm
              initial={
                profile ?? {
                  ...BLANK_PROFILE_FORM,
                  fullName: detail.accountName,
                }
              }
              save={save}
              forStaff
            />
          </section>

          <section aria-labelledby="delete-h" className="mt-10">
            <h2 id="delete-h" className="mb-1.5 text-h3">
              Delete this postdoc
            </h2>
            <p className="mb-4 text-small text-ink-2">
              Deletes their account, appointment details, checklist progress,
              workbook answers and IDP. This can’t be undone. If they sign up
              again with the same email, they start over.
            </p>
            {error && (
              <p role="alert" className="mb-3 font-semibold text-late">
                {error}
              </p>
            )}
            {confirming ? (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 rounded bg-wash px-4 py-3"
              >
                <span>Delete {name}’s account for good?</span>
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={deleting}
                  className={`inline-flex min-h-9 cursor-pointer items-center rounded border-[1.5px] border-late bg-late px-3 py-1.5 text-small font-semibold text-paper ${BUSY}`}
                >
                  Delete
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={cancelDelete}
                  disabled={deleting}
                  className={`inline-flex min-h-9 cursor-pointer items-center rounded border-[1.5px] border-yale-blue bg-paper px-3 py-1.5 text-small font-semibold text-yale-blue hover:bg-tint ${BUSY}`}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                id="delete-postdoc"
                type="button"
                onClick={() => setConfirming(true)}
                className="inline-flex min-h-9 cursor-pointer items-center rounded border-[1.5px] border-late bg-paper px-3 py-1.5 text-small font-semibold text-late hover:bg-wash"
              >
                Delete postdoc
              </button>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

function ChecklistProgress({
  start: startIso,
  visa,
  done,
  today,
}: {
  start: string
  visa: Visa
  done: string[]
  today: Date
}) {
  const start = parseDate(startIso)
  const doneIds = new Set(done)
  const rows = TASKS.filter((task) => appliesTo(task, visa)).map((task) => ({
    task,
    status: taskStatus(task, { start, today, done: doneIds.has(task.id) }),
  }))
  const doneCount = rows.filter((row) => row.status.kind === 'done').length
  const overdueCount = rows.filter(
    (row) => row.status.kind === 'overdue',
  ).length
  const phases = PHASES.map((phase) => ({
    phase,
    rows: rows.filter((row) => row.task.phase === phase.id),
  })).filter((p) => p.rows.length > 0)

  return (
    <section aria-labelledby="checklist-h" className="mb-10">
      <h2 id="checklist-h" className="mb-1.5 text-h2">
        Checklist
      </h2>
      <p className="mb-5 text-ink-2">
        {doneCount} of {rows.length} tasks done.{' '}
        {overdueCount === 0
          ? 'Nothing is overdue.'
          : `${overdueCount} required ${overdueCount === 1 ? 'task is' : 'tasks are'} overdue.`}{' '}
        Due dates count from their start date, {formatDate(start, true)}.
      </p>
      {phases.map(({ phase, rows: phaseRows }) => {
        const phaseDone = phaseRows.filter(
          (row) => row.status.kind === 'done',
        ).length
        const status: Status =
          phaseDone === phaseRows.length
            ? 'done'
            : phaseRows.some((row) => row.status.kind === 'overdue')
              ? 'overdue'
              : phaseDone > 0
                ? 'in-progress'
                : 'not-started'
        // Two phases are called "First 30 days", so say which.
        const title =
          phase.group === 'international'
            ? `International scholars: ${phase.title}`
            : phase.title
        return (
          <section
            key={phase.id}
            aria-labelledby={`phase-${phase.id}`}
            className="mb-7"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5 border-b-2 border-ink pb-2">
              <h3 id={`phase-${phase.id}`} className="text-h3">
                {title}
              </h3>
              <span className="inline-flex items-center gap-1.75 text-small text-ink-2">
                <StatusIcon status={status} />
                {phaseDone} of {phaseRows.length} done
              </span>
            </div>
            <ul>
              {phaseRows.map(({ task, status: taskState }) => (
                <li key={task.id} className="border-b border-line py-3">
                  <p
                    className={`font-semibold ${taskState.kind === 'done' ? 'text-ink-2' : ''}`}
                  >
                    {task.title}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-small text-ink-2">
                    <Pill variant={task.required ? 'required' : 'default'}>
                      {task.required ? 'Required' : 'Optional'}
                    </Pill>
                    <DueInfo task={task} status={taskState} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </section>
  )
}

function WorkbookProgress({ workbook }: { workbook: WorkbookStatus | null }) {
  const statusOf = (sectionId: string): SectionStatus =>
    workbook?.[sectionId] ?? 'not-started'
  const doneCount = SECTIONS_WITH_QUESTIONS.filter(
    ({ section }) => statusOf(section.id) === 'done',
  ).length
  const startedCount = SECTIONS_WITH_QUESTIONS.filter(
    ({ section }) => statusOf(section.id) !== 'not-started',
  ).length
  const modules = MODULES.map((module) => ({
    module,
    sections: SECTIONS_WITH_QUESTIONS.filter(
      (entry) => entry.module.id === module.id,
    ).map((entry) => entry.section),
  })).filter((m) => m.sections.length > 0)

  return (
    <section aria-labelledby="workbook-h">
      <h2 id="workbook-h" className="mb-1.5 text-h2">
        Workbook
      </h2>
      {workbook === null ? (
        <p role="alert" className="font-semibold text-late">
          Couldn’t load their workbook status. Reload the page to try again.
        </p>
      ) : (
        <>
          <p className="mb-5 text-ink-2">
            {doneCount} of {SECTIONS_WITH_QUESTIONS.length} sections done,{' '}
            {startedCount} started. Their answers are private, so only each
            section’s status shows here.
          </p>
          {modules.map(({ module, sections }) => (
            <section
              key={module.id}
              aria-labelledby={`module-${module.id}`}
              className="mb-7"
            >
              <h3
                id={`module-${module.id}`}
                className="border-b-2 border-ink pb-2 text-h3"
              >
                {module.ref}. {module.title}
              </h3>
              <ul>
                {sections.map((section) => {
                  const status = statusOf(section.id)
                  return (
                    <li
                      key={section.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-line py-2.5"
                    >
                      <span>
                        <span className="text-ink-2 tabular-nums">
                          {section.ref}
                        </span>{' '}
                        {section.title}
                      </span>
                      <span className="inline-flex items-center gap-1.75 text-small whitespace-nowrap text-ink-2">
                        <StatusIcon status={status} />
                        {SECTION_STATUS[status]}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </section>
  )
}

/** 'YYYY-MM-DD' → "today" or a date, as on the overview. */
function lastActive(day: string, today: Date): string {
  const date = parseDate(day)
  return daysBetween(date, today) === 0 ? 'today' : formatDate(date, true)
}
