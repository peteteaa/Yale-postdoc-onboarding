'use client'

import { PRIMARY_BUTTON } from '#/components/Form'
import { Pill } from '#/components/Pill'
import type { Status } from '#/components/StatusIcon'
import { StatusIcon } from '#/components/StatusIcon'
import { TASKS } from '#/data/checklist'
import type { PlanStage, PlanWeek } from '#/data/firstYearPlan'
import { PLAN_STAGES } from '#/data/firstYearPlan'
import { appliesTo } from '#/lib/checklist'
import type { MyChecklist } from '#/lib/supabase/progress'
import {
  addDays,
  addMonths,
  daysBetween,
  formatDate,
  parseDate,
} from '#/lib/dates'
import Link from 'next/link'
import { Fragment, useState } from 'react'

const CARD =
  'min-w-0 rounded border border-card-line bg-paper p-4.5 shadow-card md:p-6'

const STATUS_TEXT: Record<Status, string> = {
  done: 'Done',
  'in-progress': 'In progress',
  'not-started': 'Not started',
  overdue: 'Still open',
}

/** First and last day of a week of the plan. Week 1 starts on the start date. */
function weekRange(start: Date, week: number): [Date, Date] {
  return [addDays(start, (week - 1) * 7), addDays(start, week * 7 - 1)]
}

/** "Sep 1–7", or "Sep 29 – Oct 5" across months. */
function formatRange(first: Date, last: Date): string {
  return first.getUTCMonth() === last.getUTCMonth()
    ? `${formatDate(first)}–${last.getUTCDate()}`
    : `${formatDate(first)} – ${formatDate(last)}`
}

/** "today", "in 1 day", "in 8 days" */
function daysAway(days: number): string {
  if (days === 0) return 'today'
  return `in ${days} ${days === 1 ? 'day' : 'days'}`
}

/** Where a stage starts, and the date shown above its title. */
function stageDates(stage: PlanStage, start: Date) {
  if (stage.kind === 'checkpoint') {
    const at = addMonths(start, stage.months)
    return { at, label: formatDate(at, true) }
  }
  const first = weekRange(start, stage.weeks[0].week)[0]
  const last = weekRange(start, stage.weeks[stage.weeks.length - 1].week)[1]
  return {
    at: first,
    last,
    label: `${formatDate(first)} – ${formatDate(last)}`,
  }
}

export function FirstYearPlan({
  today: todayIso,
  checklist,
  workbookHrefs,
}: {
  today: string
  /** Their start date, visa and checked-off tasks, as on Home. */
  checklist: MyChecklist
  /** Each workbook number the plan links to, and its section page. */
  workbookHrefs: Record<string, string>
}) {
  const today = parseDate(todayIso)
  const start = parseDate(checklist.start)
  const day = daysBetween(start, today) + 1
  const week = Math.floor((day - 1) / 7) + 1
  const inWeeks = day >= 1 && week >= 1 && week <= 12

  // Weeks marked done. Nothing is saved yet.
  // TODO: save to Supabase, like the workbook answers
  const [done, setDone] = useState(() => new Set<number>())
  const toggle = (n: number) =>
    setDone((prev) => {
      const next = new Set(prev)
      if (!next.delete(n)) next.add(n)
      return next
    })

  const tasks = TASKS.filter((task) => appliesTo(task, checklist.visa))
  const checklistTotal = tasks.length
  const checklistDone = tasks.filter((task) =>
    checklist.done.includes(task.id),
  ).length

  const stageStatus = (stage: PlanStage): Status => {
    const dates = stageDates(stage, start)
    if (stage.kind === 'checkpoint') {
      // Orientation is done once it's happened. Later checkpoints are in
      // progress once their date passes.
      if (stage.months === 0 && today >= dates.at) return 'done'
      return dates.at < today ? 'in-progress' : 'not-started'
    }
    const weeks = stage.weeks.map((w) => w.week)
    const past = dates.last! < today
    if (weeks.every((n) => done.has(n))) return 'done'
    if (
      (inWeeks && weeks.includes(week)) ||
      (past && weeks.some((n) => done.has(n)))
    )
      return 'in-progress'
    return past ? 'overdue' : 'not-started'
  }

  const nextMilestone = PLAN_STAGES.flatMap((stage) =>
    stage.kind === 'checkpoint' ? [stage] : [],
  ).find((stage) => addMonths(start, stage.months) > today)
  const nextDate = nextMilestone && addMonths(start, nextMilestone.months)
  const openPast = Array.from({ length: 12 }, (_, i) => i + 1).filter(
    (n) => weekRange(start, n)[1] < today && !done.has(n),
  ).length

  // The "Today" line goes before the first future stage, unless today is in
  // the weekly plan, where "This week" marks it instead.
  const todayLineBefore = inWeeks
    ? null
    : PLAN_STAGES.find((stage) => stageDates(stage, start).at > today)?.id

  return (
    <main className="mx-auto max-w-page px-4 pt-6 pb-12 md:px-10 md:pt-10 md:pb-18">
      <div className="mb-7 max-w-195">
        <h1 className="mb-2.5 text-h1 text-yale-blue">My first-year plan</h1>
        <p className="max-w-[65ch] text-lede text-ink-2">
          Built from the OPA workbook and your start date. About an hour a week
          gets you ready for your Initial IDP meeting at 3 months.
        </p>
      </div>

      <div className="grid items-start gap-9 md:grid-cols-[minmax(0,1fr)_300px]">
        <ol>
          {PLAN_STAGES.map((stage, i) => {
            const status = stageStatus(stage)
            const { label } = stageDates(stage, start)
            const last = i === PLAN_STAGES.length - 1
            const when =
              stage.kind === 'checkpoint'
                ? stage.when
                : `Weeks ${stage.weeks[0].week}–${stage.weeks[stage.weeks.length - 1].week}`
            return (
              <Fragment key={stage.id}>
                {stage.id === todayLineBefore && (
                  <li className="mb-6.5 flex items-center gap-3 text-small font-bold text-late after:flex-1 after:border-t-2 after:border-dashed after:border-late">
                    Today · {formatDate(today)}
                  </li>
                )}
                <li className="relative grid grid-cols-[32px_minmax(0,1fr)] gap-4 pb-7.5">
                  {!last && (
                    <span
                      aria-hidden="true"
                      className="absolute top-8 bottom-0 left-[15px] w-0.5 bg-line"
                    />
                  )}
                  <span className="grid size-8 place-items-center">
                    <StatusIcon status={status} className="size-7" />
                    <span className="sr-only">{STATUS_TEXT[status]}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="mt-1.5 mb-1 text-label font-semibold tracking-label text-ink-2 uppercase">
                      {when} · {label}
                    </p>
                    <h2
                      className={`mb-2 text-h3 ${status === 'not-started' ? 'text-ink-2' : ''}`}
                    >
                      {stage.title}
                    </h2>
                    {stage.kind === 'checkpoint' ? (
                      <ul className="mt-1.5 list-disc pl-5 text-ink-2">
                        {stage.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <>
                        {stage.note && (
                          <p className="text-small text-ink-2">
                            {stage.note} Checklist: {checklistDone} of{' '}
                            {checklistTotal} tasks done.{' '}
                            <Link href="/checklist">Open checklist</Link>
                          </p>
                        )}
                        <ul className="mt-2.5">
                          {stage.weeks.map((w) => (
                            <WeekRow
                              workbookHrefs={workbookHrefs}
                              key={w.week}
                              week={w}
                              range={weekRange(start, w.week)}
                              now={inWeeks && w.week === week}
                              today={today}
                              done={done.has(w.week)}
                              onToggle={() => toggle(w.week)}
                            />
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                </li>
              </Fragment>
            )
          })}
        </ol>

        <aside aria-label="Plan summary" className="grid min-w-0 gap-5">
          <section aria-labelledby="glance-h" className={CARD}>
            <h2 id="glance-h" className="mb-2 text-h3">
              At a glance
            </h2>
            <dl className="grid gap-3.5">
              <div>
                <dt className="text-caption text-ink-2">Today</dt>
                <dd className="mt-0.5 font-semibold">
                  {formatDate(today)}
                  {day >= 1 && ` · Day ${day}, week ${week}`}
                </dd>
              </div>
              {nextMilestone && nextDate && (
                <div>
                  <dt className="text-caption text-ink-2">Next milestone</dt>
                  <dd className="mt-0.5 font-semibold">
                    {nextMilestone.title}
                    <br />
                    {formatDate(nextDate, true)} ·{' '}
                    {daysAway(daysBetween(today, nextDate))}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-caption text-ink-2">
                  Earlier weeks still open
                </dt>
                <dd className="mt-0.5 font-semibold">{openPast}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-2">Start date</dt>
                <dd className="mt-0.5 font-semibold">
                  {formatDate(start, true)} ·{' '}
                  <Link href="/settings">Change</Link>
                </dd>
              </div>
            </dl>
            <Link
              href="/idp"
              className={`${PRIMARY_BUTTON} mt-5 w-full no-underline`}
            >
              Open IDP document
            </Link>
          </section>

          <section aria-labelledby="how-h" className={CARD}>
            <h2 id="how-h" className="mb-2 text-h3">
              How the plan works
            </h2>
            <p className="text-small text-ink-2">
              Months 1 and 2 take about an hour a week. In month 3 you fill in
              your Initial IDP and share it with your mentor before your
              meeting.
            </p>
          </section>
        </aside>
      </div>
    </main>
  )
}

function WeekRow({
  workbookHrefs,
  week,
  range,
  now,
  today,
  done,
  onToggle,
}: {
  workbookHrefs: Record<string, string>
  week: PlanWeek
  range: [Date, Date]
  now: boolean
  today: Date
  done: boolean
  onToggle: () => void
}) {
  const inputId = `week-${week.week}`
  const stillOpen = !done && range[1] < today

  return (
    <li
      aria-current={now ? 'date' : undefined}
      className={`grid grid-cols-[24px_minmax(0,1fr)] gap-2.5 py-2.75 ${now ? '-mx-3 rounded bg-tint px-3' : 'border-t border-line'}`}
    >
      <input
        id={inputId}
        type="checkbox"
        checked={done}
        onChange={onToggle}
        className="mt-0.5 size-5 cursor-pointer accent-yale-blue"
      />
      <div className="min-w-0">
        <label
          htmlFor={inputId}
          className="block cursor-pointer leading-[1.35] font-semibold"
        >
          Week {week.week}: {week.title}
        </label>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-small text-ink-2">
          <span className="tabular-nums">{formatRange(...range)}</span>
          <span>· {week.time}</span>
          {now && <Pill variant="now">This week</Pill>}
          {stillOpen && <Pill>Still open</Pill>}
          <span>
            ·{' '}
            {week.links.map((link, i) => (
              <Fragment key={link.label}>
                {i > 0 && ', '}
                <Link
                  href={
                    'href' in link ? link.href : workbookHrefs[link.workbookRef]
                  }
                >
                  {link.label}
                </Link>
              </Fragment>
            ))}
          </span>
        </div>
      </div>
    </li>
  )
}
