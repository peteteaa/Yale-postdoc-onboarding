'use client'

import { deleteEvent, saveEvent } from '#/app/admin/events/actions'
import type { EventActionResult } from '#/app/admin/events/actions'
import { setFeatureFlag } from '#/app/admin/features/actions'
import {
  addOrientationSession,
  removeOrientationSession,
} from '#/app/admin/orientation/actions'
import { setAdmin } from '#/app/admin/staff/actions'
import {
  BUSY,
  Field,
  GHOST_BUTTON,
  INPUT,
  LINK_BUTTON,
  PRIMARY_BUTTON,
} from '#/components/Form'
import { Pill } from '#/components/Pill'
import { TableScroll } from '#/components/TableScroll'
import type { Status } from '#/components/StatusIcon'
import { StatusIcon } from '#/components/StatusIcon'
import type { PhaseId } from '#/data/checklist'
import { TASKS } from '#/data/checklist'
import type { EventStatus, PostdocEvent } from '#/data/events'
import type { FeatureFlagId, FeatureFlags } from '#/data/features'
import { FEATURE_FLAGS } from '#/data/features'
import { EVENT_CATEGORIES } from '#/data/events'
import type {
  CompletionOverview,
  NewAccount,
  PostdocProgress,
} from '#/data/postdocs'
import type { WorkbookStatus } from '#/data/workbook'
import { workbookProgress } from '#/data/workbook'
import { inactiveSince } from '#/lib/activity'
import { appliesTo, taskStatus } from '#/lib/checklist'
import {
  daysBetween,
  formatDate,
  formatMonth,
  formatTimeRange,
  parseDate,
} from '#/lib/dates'
import type { EventForm, EventFormErrors, EventFormField } from '#/lib/events'
import { BLANK_EVENT_FORM, validateEvent } from '#/lib/events'
import type { StaffAccount } from '#/lib/supabase/staff'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { flushSync } from 'react-dom'

const VIEWS: { href: string; label: string }[] = [
  { href: '/admin/overview', label: 'Completion overview' },
  { href: '/admin/events', label: 'Events' },
  { href: '/admin/resources', label: 'Resources' },
  { href: '/admin/orientation', label: 'Orientation' },
  { href: '/admin/staff', label: 'Staff' },
  { href: '/admin/features', label: 'Features' },
]

/** The staff tabs around each admin page. Used by the admin layout. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  return (
    <>
      <nav aria-label="Staff pages" className="border-b border-line">
        <ul className="mx-auto flex max-w-page flex-wrap gap-x-7 px-4 md:px-10">
          {VIEWS.map((option) => (
            <li key={option.href}>
              <Link
                href={option.href}
                aria-current={
                  // Also on the pages under it, e.g. a postdoc's page.
                  pathname === option.href ||
                  pathname.startsWith(`${option.href}/`)
                    ? 'page'
                    : undefined
                }
                className="block border-b-3 border-transparent pt-3.5 pb-2.75 text-medium text-ink no-underline hover:border-line aria-[current=page]:border-yale-blue aria-[current=page]:font-semibold"
              >
                {option.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main className="mx-auto max-w-page px-4 pt-6 pb-12 md:px-10 md:pt-10 md:pb-18">
        {children}
      </main>
    </>
  )
}

/* Completion overview */

/** Table columns for checklist progress, each covering one or more phases. */
const COLUMNS: { label: string; phases: PhaseId[] }[] = [
  { label: 'First day', phases: ['first-day'] },
  { label: 'First week', phases: ['first-week'] },
  { label: 'First 30 days', phases: ['first-30-days'] },
  {
    label: 'International',
    phases: ['intl-first-3-days', 'intl-first-30-days'],
  },
]

type CohortTotal = {
  label: string
  value: string
  detail: string
  percent?: number
  warn?: boolean
}

type ColumnProgress = { done: number; total: number; overdue: boolean }

/** Sections done and started. null if it couldn't be loaded. */
type WorkbookCount = ReturnType<typeof workbookProgress> | null

type PostdocRow = {
  kind: 'postdoc'
  postdoc: PostdocProgress
  /** One per column. null when none of its tasks apply to this postdoc. */
  columns: (ColumnProgress | null)[]
  overdue: boolean
  workbook: WorkbookCount
  /** The day they became inactive, or null if they're active. */
  inactiveSince: Date | null
}

/** Signed up but hasn't added their appointment details yet. */
type NewAccountRow = {
  kind: 'new-account'
  account: NewAccount
  workbook: WorkbookCount
  /** The day they became inactive, or null if they're active. */
  inactiveSince: Date | null
}

const countWorkbook = (status: WorkbookStatus | null): WorkbookCount =>
  status && workbookProgress(status)

/** "1 postdoc", "2 postdocs". */
const postdocCount = (n: number) => `${n} ${n === 1 ? 'postdoc' : 'postdocs'}`

const notStarted = (workbook: WorkbookCount) => workbook?.started === 0

type Row = PostdocRow | NewAccountRow

/** Their name, or their email if they haven't given one. */
const nameOf = (row: Row) =>
  row.kind === 'postdoc'
    ? row.postdoc.fullName
    : row.account.fullName || row.account.email

type SortOrder = 'start-newest' | 'start-oldest' | 'name'

/**
 * Orders rows for the table and the CSV. Start dates are 'YYYY-MM-DD', so they
 * compare as strings. People without a start date (new accounts) go last in
 * both date orders, and ties fall back to name, so the order never jumps.
 */
function compareRows(order: SortOrder) {
  return (a: Row, b: Row): number => {
    const byName = nameOf(a).localeCompare(nameOf(b))
    if (order === 'name') return byName
    const startA = a.kind === 'postdoc' ? a.postdoc.start : ''
    const startB = b.kind === 'postdoc' ? b.postdoc.start : ''
    if (startA === startB) return byName
    if (!startA) return 1
    if (!startB) return -1
    return (order === 'start-newest' ? -1 : 1) * startA.localeCompare(startB)
  }
}

function rowFor(postdoc: PostdocProgress, today: Date): PostdocRow {
  const start = parseDate(postdoc.start)
  const doneIds = new Set(postdoc.done)
  const columns = COLUMNS.map((column) => {
    const tasks = TASKS.filter(
      (task) =>
        column.phases.includes(task.phase) && appliesTo(task, postdoc.visa),
    )
    if (tasks.length === 0) return null
    return {
      done: tasks.filter((task) => doneIds.has(task.id)).length,
      total: tasks.length,
      overdue: tasks.some(
        (task) =>
          taskStatus(task, { start, today, done: doneIds.has(task.id) })
            .kind === 'overdue',
      ),
    }
  })
  return {
    kind: 'postdoc',
    postdoc,
    columns,
    overdue: columns.some((column) => column?.overdue),
    workbook: countWorkbook(postdoc.workbook),
    inactiveSince: inactiveSince(postdoc.lastActive, today),
  }
}

const isComplete = (column: ColumnProgress | null) =>
  column === null || column.done === column.total

/**
 * Totals over everyone with appointment details, so filtering the table
 * doesn't change them. Inactive people count too: they're often the ones
 * with overdue tasks.
 */
function cohortTotals(rows: PostdocRow[]): CohortTotal[] {
  const count = rows.length
  const percentCard = (label: string, n: number): CohortTotal =>
    count === 0
      ? { label, value: '—', detail: 'No appointment details yet' }
      : {
          label,
          value: `${Math.round((n / count) * 100)}%`,
          detail: `${n} of ${postdocCount(count)}`,
          percent: Math.round((n / count) * 100),
        }
  const overdue = rows.filter((row) => row.overdue)
  return [
    percentCard(
      'First-day tasks done',
      rows.filter((row) => isComplete(row.columns[0])).length,
    ),
    percentCard(
      'Checklist done',
      rows.filter((row) => row.columns.every(isComplete)).length,
    ),
    {
      label: 'Have an overdue required task',
      value: String(overdue.length),
      detail: `${overdue.length === 1 ? 'postdoc' : 'postdocs'}, ${overdue.filter((row) => row.postdoc.visa !== 'domestic').length} of them international`,
      warn: true,
    },
    rows.some((row) => row.workbook === null)
      ? { label: 'Started the workbook', value: '—', detail: 'Couldn’t load' }
      : percentCard(
          'Started the workbook',
          rows.filter((row) => !notStarted(row.workbook)).length,
        ),
  ]
}

type Filters = {
  search: string
  department: string
  startMonth: string
  group: 'all' | 'international' | 'domestic'
  status: 'all' | 'overdue' | 'no-details' | 'workbook-not-started'
  activity: 'active' | 'inactive' | 'everyone'
}

const NO_FILTERS: Filters = {
  search: '',
  department: 'all',
  startMonth: 'all',
  group: 'all',
  status: 'all',
  activity: 'everyone',
}

function matches(row: Row, filters: Filters): boolean {
  const search = filters.search.trim().toLowerCase()
  const found = (...values: string[]) =>
    !search || values.some((value) => value.toLowerCase().includes(search))

  // Everyone shows by default: inactive people are often the ones falling
  // behind, so OPA needs to see them.
  if (
    filters.activity !== 'everyone' &&
    (filters.activity === 'active') !== (row.inactiveSince === null)
  )
    return false

  if (row.kind === 'new-account') {
    // They have no department, start date, visa or checklist yet, so only a
    // search or the "No appointment details" or workbook status finds them.
    return (
      found(row.account.fullName, row.account.email) &&
      filters.department === 'all' &&
      filters.startMonth === 'all' &&
      filters.group === 'all' &&
      (filters.status === 'all' ||
        filters.status === 'no-details' ||
        (filters.status === 'workbook-not-started' && notStarted(row.workbook)))
    )
  }

  const { postdoc } = row
  return (
    found(postdoc.fullName, postdoc.netId, postdoc.email) &&
    (filters.department === 'all' ||
      postdoc.department === filters.department) &&
    (filters.startMonth === 'all' ||
      postdoc.start.startsWith(filters.startMonth)) &&
    (filters.group === 'all' ||
      (filters.group === 'international') === (postdoc.visa !== 'domestic')) &&
    (filters.status === 'all' ||
      (filters.status === 'overdue' && row.overdue) ||
      (filters.status === 'workbook-not-started' && notStarted(row.workbook)))
  )
}

/** People per page in the completion table. */
const PAGE_SIZE = 20

/**
 * Which slice of `total` rows to show. A page past the end (the list got
 * shorter) is pulled back to the last page, so it's never empty while rows
 * exist. `start` and `end` are 0-based slice bounds.
 */
function pageWindow(total: number, requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(Math.max(1, requestedPage), pageCount)
  const start = (page - 1) * PAGE_SIZE
  return { page, pageCount, start, end: Math.min(start + PAGE_SIZE, total) }
}

/**
 * /admin/overview. `overview` comes from Supabase (null if it couldn’t be
 * loaded); `today` is 'YYYY-MM-DD' in New Haven.
 */
export function OverviewView({
  overview,
  today,
  deleted = null,
}: {
  overview: CompletionOverview | null
  today: string
  /** The name of someone just deleted from their page, to confirm it. */
  deleted?: string | null
}) {
  // Focused on arrival, so keyboard and screen-reader users hear it and
  // start from the top of the page they were sent to.
  const deletedRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (deleted) deletedRef.current?.focus()
  }, [deleted])
  const deletedNotice = deleted && (
    <p
      ref={deletedRef}
      role="status"
      tabIndex={-1}
      className="mb-6 rounded bg-tint px-3.5 py-3"
    >
      {deleted}’s account was deleted.
    </p>
  )

  // Every change to the filters or the sort goes back to page 1, so the
  // new list doesn't open part-way down.
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(NO_FILTERS)
  const setFilter = <TKey extends keyof Filters>(
    key: TKey,
    value: Filters[TKey],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setPage(1)
  }
  const clearFilters = () => {
    setFilters(NO_FILTERS)
    setPage(1)
    // The button goes away once rows show again, so focus would fall to the
    // page. The search box is where people start filtering again (WCAG 2.4.3).
    document.getElementById('filter-search')?.focus()
  }

  // Not part of `filters`, so "Clear filters" keeps the chosen order.
  const [sortOrder, setSortOrder] = useState<SortOrder>('start-newest')
  const changeSortOrder = (value: SortOrder) => {
    setSortOrder(value)
    setPage(1)
  }

  const tableRef = useRef<HTMLDivElement>(null)
  // Pressing Next on the second-to-last page disables it while it has focus,
  // which would drop focus to the page body. So after every page change,
  // focus goes to the table (it's focusable, and named), which also starts
  // screen-reader users on the new rows. Scroll it into view too: the buttons
  // are below the table, so the new rows would otherwise be off screen.
  const goToPage = (next: number) => {
    setPage(next)
    const region = tableRef.current?.querySelector<HTMLElement>('[tabindex]')
    region?.focus({ preventScroll: true })
    tableRef.current?.scrollIntoView({ block: 'start' })
  }

  const todayDate = parseDate(today)
  const postdocRows = (overview?.postdocs ?? []).map((postdoc) =>
    rowFor(postdoc, todayDate),
  )
  const allRows: Row[] = [
    ...postdocRows,
    ...(overview?.newAccounts ?? []).map((account): NewAccountRow => ({
      kind: 'new-account',
      account,
      workbook: countWorkbook(account.workbook),
      inactiveSince: inactiveSince(account.lastActive, todayDate),
    })),
  ]
  const departments = [...new Set(postdocRows.map((r) => r.postdoc.department))]
    .filter(Boolean)
    .sort()
  // 'YYYY-MM' of each start date, oldest first
  const startMonths = [
    ...new Set(postdocRows.map((r) => r.postdoc.start.slice(0, 7))),
  ].sort()
  const totals = cohortTotals(postdocRows)
  const rows = allRows
    .filter((row) => matches(row, filters))
    .sort(compareRows(sortOrder))
  const view = pageWindow(rows.length, page)
  const pageRows = rows.slice(view.start, view.end)

  const heading = (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-180">
        <h1 className="mb-2.5 text-h1 text-yale-blue">Completion overview</h1>
        <p className="max-w-[65ch] text-lede text-ink-2">
          Checklist and workbook status for each postdoc. Open someone to see
          each task or change their appointment details. Workbook answers and
          IDPs are never shown here.
        </p>
      </div>
      {overview && (
        <button
          type="button"
          className={GHOST_BUTTON}
          onClick={() => downloadCsv(rows)}
        >
          Export CSV
        </button>
      )}
    </div>
  )

  if (overview === null)
    return (
      <>
        {heading}
        {deletedNotice}
        <p role="alert" className="font-semibold text-late">
          Couldn’t load postdoc progress. Reload the page to try again.
        </p>
      </>
    )

  return (
    <>
      {heading}
      {deletedNotice}

      <ul
        aria-label="Cohort totals"
        className="mb-7.5 grid grid-cols-2 gap-4 md:grid-cols-4"
      >
        {totals.map((total) => (
          <li
            key={total.label}
            className="rounded border border-card-line bg-paper px-4.5 pt-4.5 pb-4"
          >
            <p className="mb-1.5 text-small text-ink-2">{total.label}</p>
            <p
              className={`mb-1.5 font-serif text-stat tabular-nums ${total.warn ? 'text-late' : 'text-yale-blue'}`}
            >
              {total.value}
            </p>
            <p className="mb-2.5 text-caption text-ink-2">{total.detail}</p>
            {total.percent !== undefined && (
              <div
                aria-hidden="true"
                className="h-2 overflow-hidden rounded-full bg-line"
              >
                <div
                  className="h-full rounded-full bg-yale-blue"
                  style={{ width: `${total.percent}%` }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="mb-3 grid grid-cols-2 items-end gap-3 md:grid-cols-3 lg:grid-cols-[minmax(0,1.6fr)_repeat(5,minmax(0,1fr))]">
        <div className="col-span-2 md:col-span-3 lg:col-span-1">
          <label
            htmlFor="filter-search"
            className="mb-1 block text-caption font-semibold"
          >
            Search
          </label>
          <input
            id="filter-search"
            type="search"
            placeholder="Name, NetID or email"
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            className={INPUT}
          />
        </div>
        <SelectFilter
          id="filter-department"
          label="Department"
          value={filters.department}
          onChange={(value) => setFilter('department', value)}
          options={[
            { value: 'all', label: 'All departments' },
            ...departments.map((d) => ({ value: d, label: d })),
          ]}
        />
        <SelectFilter
          id="filter-start"
          label="Start date"
          value={filters.startMonth}
          onChange={(value) => setFilter('startMonth', value)}
          options={[
            { value: 'all', label: 'Any month' },
            ...startMonths.map((month) => ({
              value: month,
              label: formatMonth(parseDate(`${month}-01`)),
            })),
          ]}
        />
        <SelectFilter
          id="filter-group"
          label="International"
          value={filters.group}
          onChange={(value) => setFilter('group', value)}
          options={[
            { value: 'all', label: 'Everyone' },
            { value: 'international', label: 'International' },
            { value: 'domestic', label: 'Domestic' },
          ]}
        />
        <SelectFilter
          id="filter-status"
          label="Status"
          value={filters.status}
          onChange={(value) => setFilter('status', value)}
          options={[
            { value: 'all', label: 'Any status' },
            { value: 'overdue', label: 'Has an overdue task' },
            { value: 'no-details', label: 'No appointment details' },
            { value: 'workbook-not-started', label: 'Workbook not started' },
          ]}
        />
        <SelectFilter
          id="filter-activity"
          label="Activity"
          value={filters.activity}
          onChange={(value) => setFilter('activity', value)}
          options={[
            { value: 'everyone', label: 'Everyone' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
      </div>

      {/* Its own row: the filter grid is already full with six controls. */}
      <div className="mb-4 max-w-60">
        <SelectFilter
          id="sort-order"
          label="Sort by"
          value={sortOrder}
          onChange={changeSortOrder}
          options={[
            { value: 'start-newest', label: 'Start date, newest first' },
            { value: 'start-oldest', label: 'Start date, oldest first' },
            { value: 'name', label: 'Name' },
          ]}
        />
      </div>

      {overview.newAccounts === null && (
        <p role="alert" className="mb-4 text-small text-late">
          Couldn’t load the people who haven’t added their appointment details
          yet, so they’re missing below. Reload the page to try again.
        </p>
      )}

      <div ref={tableRef}>
        <TableScroll label="Postdoc completion status">
          <table className="w-full border-collapse text-small">
            <caption className="sr-only">Postdoc completion status</caption>
            <thead>
              <tr>
                <TableHeader>Postdoc</TableHeader>
                <TableHeader>Department</TableHeader>
                <TableHeader>Start</TableHeader>
                {COLUMNS.map((column) => (
                  <TableHeader key={column.label}>{column.label}</TableHeader>
                ))}
                <TableHeader>Workbook</TableHeader>
                <TableHeader>Last active</TableHeader>
              </tr>
            </thead>
            <tbody>
              {rows.length > 0 ? (
                pageRows.map((row) =>
                  row.kind === 'new-account' ? (
                    <tr key={row.account.userId} className={ROW}>
                      <th scope="row" className={CELL}>
                        <Link
                          href={`/admin/overview/${row.account.userId}`}
                          className="font-semibold"
                        >
                          {nameOf(row)}
                        </Link>
                        {row.account.fullName && (
                          <span className="block text-micro text-ink-2">
                            {row.account.email}
                          </span>
                        )}
                        {row.inactiveSince && <InactivePill />}
                      </th>
                      <td colSpan={2 + COLUMNS.length} className={CELL}>
                        <span className="text-ink-2">
                          Hasn’t added appointment details yet
                        </span>
                      </td>
                      <td className={CELL}>
                        <WorkbookCell workbook={row.workbook} />
                      </td>
                      <td className={NO_WRAP}>
                        {lastActive(row.account.lastActive, todayDate)}
                      </td>
                    </tr>
                  ) : (
                    <tr key={row.postdoc.userId} className={ROW}>
                      <th scope="row" className={CELL}>
                        <Link
                          href={`/admin/overview/${row.postdoc.userId}`}
                          className="font-semibold"
                        >
                          {row.postdoc.fullName}
                        </Link>
                        {row.postdoc.netId && (
                          <span className="block text-micro text-ink-2">
                            {row.postdoc.netId}
                          </span>
                        )}
                        {row.inactiveSince && <InactivePill />}
                      </th>
                      <td className={`${CELL} min-w-37.5`}>
                        {row.postdoc.department}
                      </td>
                      <td className={NO_WRAP}>
                        {/* With the year when it isn't this year, so start
                            dates from different years don't look alike */}
                        {formatDate(
                          parseDate(row.postdoc.start),
                          row.postdoc.start.slice(0, 4) !== today.slice(0, 4),
                        )}
                      </td>
                      {row.columns.map((column, i) => (
                        <td key={COLUMNS[i].label} className={CELL}>
                          <ProgressCell progress={column} />
                        </td>
                      ))}
                      <td className={CELL}>
                        <WorkbookCell workbook={row.workbook} />
                      </td>
                      <td className={NO_WRAP}>
                        {lastActive(row.postdoc.lastActive, todayDate)}
                      </td>
                    </tr>
                  ),
                )
              ) : (
                <tr>
                  <td colSpan={5 + COLUMNS.length} className={CELL}>
                    {allRows.length === 0 ? (
                      overview.newAccounts === null ? (
                        'No postdocs have added their appointment details yet.'
                      ) : (
                        'Nobody has signed up yet.'
                      )
                    ) : (
                      <>
                        No postdocs match these filters.{' '}
                        <button
                          type="button"
                          onClick={clearFilters}
                          className={`${LINK_BUTTON} text-link`}
                        >
                          Clear filters
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TableScroll>
      </div>
      <div className="mt-2.5 flex flex-wrap justify-between gap-2.5 text-small text-ink-2">
        <p>
          {view.pageCount > 1
            ? `Showing ${view.end - view.start === 1 ? view.end : `${view.start + 1}–${view.end}`} of ${rows.length}. ${postdocCount(allRows.length)} in all.`
            : `${rows.length} shown of ${postdocCount(allRows.length)}.`}
        </p>
        <p>
          Totals above cover everyone with appointment details, not just the
          rows shown.
        </p>
      </div>
      {view.pageCount > 1 && (
        <nav
          aria-label="Table pages"
          className="mt-3 flex flex-wrap items-center justify-center gap-3"
        >
          <button
            type="button"
            className={`${GHOST_BUTTON} disabled:cursor-not-allowed disabled:opacity-60`}
            disabled={view.page === 1}
            onClick={() => goToPage(view.page - 1)}
          >
            Previous
          </button>
          <p className="text-small text-ink-2">
            Page {view.page} of {view.pageCount}
          </p>
          <button
            type="button"
            className={`${GHOST_BUTTON} disabled:cursor-not-allowed disabled:opacity-60`}
            disabled={view.page === view.pageCount}
            onClick={() => goToPage(view.page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </>
  )
}

const ROW = 'border-b border-line last:border-b-0 hover:bg-wash'
// Cells wrap so the tables fit the page. Dates use NO_WRAP so they stay on one line.
const CELL = 'px-3.5 py-3 text-left align-top'
const NO_WRAP = `${CELL} whitespace-nowrap`

/** Under the name, so it shows when the Activity filter includes them. */
function InactivePill() {
  return (
    <span className="mt-1 block">
      <Pill>Inactive</Pill>
    </span>
  )
}

function TableHeader({ children }: { children?: ReactNode }) {
  return (
    <th
      scope="col"
      className={`${CELL} border-b border-line bg-wash text-label-sm font-semibold tracking-label text-ink-2 uppercase`}
    >
      {children}
    </th>
  )
}

function SelectFilter<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string
  label: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-caption font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={INPUT}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function StatusCell({
  status,
  children,
}: {
  status: Status
  children: ReactNode
}) {
  return (
    <span className="inline-flex items-start gap-1.75">
      <StatusIcon status={status} />
      {children}
    </span>
  )
}

function ProgressCell({ progress }: { progress: ColumnProgress | null }) {
  if (!progress)
    return (
      <span className="text-ink-2">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Not applicable</span>
      </span>
    )
  const { done, total, overdue } = progress
  if (done === total) return <StatusCell status="done">Done</StatusCell>
  if (overdue)
    return (
      <StatusCell status="overdue">
        {done} of {total} · overdue
      </StatusCell>
    )
  if (done === 0)
    return <StatusCell status="not-started">Not started</StatusCell>
  return (
    <StatusCell status="in-progress">
      {done} of {total}
    </StatusCell>
  )
}

function WorkbookCell({ workbook }: { workbook: WorkbookCount }) {
  if (!workbook) return <span className="text-ink-2">Couldn’t load</span>
  return (
    <StatusCell status={workbookCellStatus(workbook)}>
      {workbookText(workbook)}
    </StatusCell>
  )
}

function workbookCellStatus({
  done,
  started,
  total,
}: NonNullable<WorkbookCount>): Status {
  if (done === total) return 'done'
  return started === 0 ? 'not-started' : 'in-progress'
}

/** "Done", "Not started" or e.g. "6 of 14 sections". */
function workbookText(workbook: WorkbookCount): string {
  if (!workbook) return 'Couldn’t load'
  const status = workbookCellStatus(workbook)
  if (status === 'done') return 'Done'
  if (status === 'not-started') return 'Not started'
  return `${workbook.done} of ${workbook.total} sections`
}

/** 'YYYY-MM-DD' → "Today" or a date. */
function lastActive(day: string, today: Date): string {
  const date = parseDate(day)
  return daysBetween(date, today) === 0 ? 'Today' : formatDate(date)
}

/** "Active" or "Inactive", for the CSV. */
const statusText = (row: Row) => (row.inactiveSince ? 'Inactive' : 'Active')

/**
 * Downloads the rows as a CSV file, with the same columns as the table plus
 * emails.
 */
function downloadCsv(rows: Row[]) {
  const header = [
    'Name',
    'NetID',
    'Email',
    'Status',
    'Department',
    'Start date',
    ...COLUMNS.map((column) => column.label),
    'Workbook',
    'Last active',
  ]
  const lines = rows.map((row) => {
    if (row.kind === 'new-account') {
      const { account } = row
      return [
        account.fullName,
        '',
        account.email,
        statusText(row),
        '',
        '',
        ...COLUMNS.map(() => 'No appointment details'),
        workbookText(row.workbook),
        account.lastActive,
      ]
    }
    const { postdoc, columns } = row
    return [
      postdoc.fullName,
      postdoc.netId,
      postdoc.email,
      statusText(row),
      postdoc.department,
      postdoc.start,
      ...columns.map((column) =>
        column
          ? `${column.done} of ${column.total}${column.overdue ? ' (overdue)' : ''}`
          : 'N/A',
      ),
      workbookText(row.workbook),
      postdoc.lastActive,
    ]
  })
  const csv = [header, ...lines]
    .map((line) => line.map(csvField).join(','))
    .join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'postdoc-completion.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function csvField(value: string): string {
  // A leading = + - or @ would make spreadsheets run the cell as a formula.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/* Manage events */

/** The result of the last save or delete. */
type Notice = { kind: 'done' | 'failed'; text: string }

const byDate = (a: PostdocEvent, b: PostdocEvent) =>
  (a.date + a.start).localeCompare(b.date + b.start)

/**
 * /admin/events. `events` comes from Supabase (null if it couldn't be
 * loaded); saving or deleting reloads it from the server.
 */
export function EventsView({ events }: { events: PostdocEvent[] | null }) {
  const [form, setForm] = useState(BLANK_EVENT_FORM)
  const [errors, setErrors] = useState<EventFormErrors>({})
  // The event being edited, or null when the form makes a new one.
  const [editingId, setEditingId] = useState<string | null>(null)
  // The event whose delete is waiting for confirmation.
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  // Result of the last action, read out by screen readers.
  const [notice, setNotice] = useState<Notice | null>(null)
  // A save or delete is on its way to Supabase.
  const [saving, startSaving] = useTransition()
  const titleRef = useRef<HTMLInputElement>(null)

  const startForm = (values: EventForm, id: string | null) => {
    setForm(values)
    setErrors({})
    setEditingId(id)
    titleRef.current?.focus()
  }

  const edit = ({ id, category, ...rest }: PostdocEvent) =>
    startForm({ ...rest, category }, id)

  /** Shows the errors and focuses the first. Returns whether there were any. */
  const showErrors = (found: EventFormErrors) => {
    setErrors(found)
    const firstError = Object.keys(found)[0]
    if (firstError) document.getElementById(`event-${firstError}`)?.focus()
    return Boolean(firstError)
  }

  const failed = (result: Extract<EventActionResult, { ok: false }>) => {
    if (result.errors) showErrors(result.errors)
    setNotice(result.message ? { kind: 'failed', text: result.message } : null)
  }

  /** Closes the delete confirmation and puts focus back on its button. */
  const cancelDelete = (id: string) => {
    flushSync(() => setConfirmingId(null))
    document.getElementById(`delete-event-${id}`)?.focus()
  }

  const remove = (event: PostdocEvent) => {
    startSaving(async () => {
      const result = await deleteEvent(event.id)
      // The confirmation (and the focused button in it) goes away, so focus the
      // message about what happened once it's on the page
      flushSync(() => {
        setConfirmingId(null)
        if (!result.ok) {
          setNotice(
            result.message ? { kind: 'failed', text: result.message } : null,
          )
          return
        }
        setNotice({ kind: 'done', text: `Deleted “${event.title}.”` })
      })
      if (result.ok && editingId === event.id) startForm(BLANK_EVENT_FORM, null)
      document.getElementById('event-notice')?.focus()
    })
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const submitter = (e.nativeEvent as SubmitEvent).submitter
    const status: EventStatus =
      submitter?.dataset.status === 'draft' ? 'draft' : 'published'
    if (showErrors(validateEvent(form, status))) return
    const title = form.title.trim()
    startSaving(async () => {
      const result = await saveEvent(editingId, form, status)
      if (!result.ok) return failed(result)
      setForm(BLANK_EVENT_FORM)
      setEditingId(null)
      setNotice({
        kind: 'done',
        text:
          status === 'published'
            ? `Published “${title}.” Postdocs can see it on Events & programs now.`
            : `Saved “${title}” as a draft. Postdocs can’t see it yet.`,
      })
    })
  }

  const field = (key: EventFormField) => ({
    id: `event-${key}`,
    error: errors[key],
  })
  const setField = (key: EventFormField, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-180">
          <h1 className="mb-2.5 text-h1 text-yale-blue">Events</h1>
          <p className="max-w-[65ch] text-lede text-ink-2">
            Published events show up right away on the postdoc Events &amp;
            programs page, and are deleted automatically once they’re over.
            Drafts stay here until you publish or delete them.
          </p>
        </div>
        <button
          type="button"
          className={PRIMARY_BUTTON}
          onClick={() => startForm(BLANK_EVENT_FORM, null)}
        >
          New event
        </button>
      </div>

      <div role="status">
        {notice?.kind === 'done' && (
          <p
            id="event-notice"
            tabIndex={-1}
            className="mb-5 rounded bg-tint px-4 py-3 text-small text-tint-ink"
          >
            {notice.text}
          </p>
        )}
      </div>
      <div role="alert">
        {notice?.kind === 'failed' && (
          <p
            id="event-notice"
            tabIndex={-1}
            className="mb-5 rounded border-[1.5px] border-late bg-paper px-4 py-3 text-small font-semibold text-late"
          >
            {notice.text}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <TableScroll label="All events">
          <table className="w-full border-collapse text-small">
            <caption className="sr-only">All events</caption>
            <thead>
              <tr>
                <TableHeader>Event</TableHeader>
                <TableHeader>Date</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>
                  <span className="sr-only">Actions</span>
                </TableHeader>
              </tr>
            </thead>
            <tbody>
              {events?.length === 0 && (
                <tr>
                  <td colSpan={4} className={CELL}>
                    No events yet.
                  </td>
                </tr>
              )}
              {events === null && (
                <tr>
                  <td colSpan={4} className={`${CELL} text-late`}>
                    Couldn’t load events. Reload the page to try again.
                  </td>
                </tr>
              )}
              {[...(events ?? [])].sort(byDate).map((event) =>
                event.id === confirmingId ? (
                  <tr
                    key={event.id}
                    className="border-b border-line bg-wash last:border-b-0"
                  >
                    <td colSpan={4} className={CELL}>
                      <div
                        role="alert"
                        className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5"
                      >
                        <span>
                          Delete “{event.title}”? Postdocs stop seeing it right
                          away.
                        </span>
                        <button
                          type="button"
                          onClick={() => remove(event)}
                          disabled={saving}
                          className={`inline-flex min-h-9 cursor-pointer items-center rounded border-[1.5px] border-late bg-late px-3 py-1.5 text-small font-semibold text-paper ${BUSY}`}
                        >
                          Delete event
                        </button>
                        <button
                          type="button"
                          autoFocus
                          onClick={() => cancelDelete(event.id)}
                          className="inline-flex min-h-9 cursor-pointer items-center rounded border-[1.5px] border-yale-blue bg-paper px-3 py-1.5 text-small font-semibold text-yale-blue hover:bg-tint"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr
                    key={event.id}
                    className="border-b border-line last:border-b-0 hover:bg-wash"
                  >
                    <th scope="row" className={`${CELL} min-w-37.5`}>
                      <span className="font-semibold">{event.title}</span>
                      <span className="block text-micro text-ink-2">
                        {EVENT_CATEGORIES[event.category]} · {event.host}
                      </span>
                    </th>
                    <td className={NO_WRAP}>
                      {formatDate(parseDate(event.date), true)}
                      <span className="block text-micro text-ink-2">
                        {formatTimeRange(event.start, event.end)}
                      </span>
                    </td>
                    <td className={CELL}>
                      <Pill variant={event.status}>
                        {event.status === 'published' ? 'Published' : 'Draft'}
                      </Pill>
                    </td>
                    <td className={NO_WRAP}>
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          onClick={() => edit(event)}
                          className={`${LINK_BUTTON} text-link`}
                        >
                          Edit<span className="sr-only"> {event.title}</span>
                        </button>
                        <button
                          id={`delete-event-${event.id}`}
                          type="button"
                          onClick={() => setConfirmingId(event.id)}
                          className={`${LINK_BUTTON} text-late`}
                        >
                          Delete<span className="sr-only"> {event.title}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </TableScroll>

        <section
          aria-labelledby="event-form-heading"
          className="rounded border border-card-line bg-paper p-4.5 shadow-card md:p-6"
        >
          <h2 id="event-form-heading" className="mb-4 text-h3">
            {editingId ? 'Edit event' : 'New event'}
          </h2>
          <form noValidate onSubmit={submit}>
            <Field label="Title" {...field('title')}>
              {(props) => (
                <input
                  {...props}
                  ref={titleRef}
                  type="text"
                  value={form.title}
                  onChange={(e) => setField('title', e.target.value)}
                  className={INPUT}
                />
              )}
            </Field>
            <Field label="Date" {...field('date')}>
              {(props) => (
                <input
                  {...props}
                  type="date"
                  value={form.date}
                  onChange={(e) => setField('date', e.target.value)}
                  className={INPUT}
                />
              )}
            </Field>
            <div className="grid grid-cols-2 gap-x-3">
              <Field label="Starts" {...field('start')}>
                {(props) => (
                  <input
                    {...props}
                    type="time"
                    value={form.start}
                    onChange={(e) => setField('start', e.target.value)}
                    className={INPUT}
                  />
                )}
              </Field>
              <Field label="Ends" {...field('end')}>
                {(props) => (
                  <input
                    {...props}
                    type="time"
                    value={form.end}
                    onChange={(e) => setField('end', e.target.value)}
                    className={INPUT}
                  />
                )}
              </Field>
            </div>
            <Field
              label="Location"
              hint="A room, a campus area, or “Online.”"
              {...field('location')}
            >
              {(props) => (
                <input
                  {...props}
                  type="text"
                  value={form.location}
                  onChange={(e) => setField('location', e.target.value)}
                  className={INPUT}
                />
              )}
            </Field>
            <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
              <Field label="Category" {...field('category')}>
                {(props) => (
                  <select
                    {...props}
                    value={form.category}
                    onChange={(e) => setField('category', e.target.value)}
                    className={INPUT}
                  >
                    <option value="">Choose one</option>
                    {Object.entries(EVENT_CATEGORIES).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Organizer" {...field('host')}>
                {(props) => (
                  <input
                    {...props}
                    type="text"
                    value={form.host}
                    onChange={(e) => setField('host', e.target.value)}
                    className={INPUT}
                  />
                )}
              </Field>
            </div>
            <Field label="Description" {...field('description')}>
              {(props) => (
                <textarea
                  {...props}
                  rows={3}
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                  className={`${INPUT} block min-h-21 resize-y`}
                />
              )}
            </Field>
            <Field
              label="Registration link"
              hint="Optional. Postdocs see a Register link that opens this page."
              {...field('link')}
            >
              {(props) => (
                <input
                  {...props}
                  type="url"
                  placeholder="https://"
                  value={form.link}
                  onChange={(e) => setField('link', e.target.value)}
                  className={INPUT}
                />
              )}
            </Field>
            <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
              <button
                type="submit"
                data-status="published"
                disabled={saving}
                className={`${PRIMARY_BUTTON} ${BUSY}`}
              >
                Publish
              </button>
              <button
                type="submit"
                data-status="draft"
                disabled={saving}
                className={`${GHOST_BUTTON} ${BUSY}`}
              >
                Save as draft
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => startForm(BLANK_EVENT_FORM, null)}
                  className={`${LINK_BUTTON} text-link`}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </>
  )
}

/* Staff */

const SMALL_BUTTON =
  'inline-flex min-h-9 cursor-pointer items-center rounded border-[1.5px] px-3 py-1.5 text-small font-semibold'
const SMALL_CANCEL = `${SMALL_BUTTON} border-yale-blue bg-paper text-yale-blue hover:bg-tint`

/** How many search results to show when adding an admin. */
const MAX_MATCHES = 10

const accountName = (account: StaffAccount) => account.fullName || account.email
const byAccountName = (a: StaffAccount, b: StaffAccount) =>
  accountName(a).localeCompare(accountName(b))

/**
 * /admin/staff: who's an admin, and adding or removing admins. `data` is null
 * if the accounts couldn't be loaded; `data.me` is the signed-in admin's id.
 */
export function StaffView({
  data,
}: {
  data: { accounts: StaffAccount[]; me: string } | null
}) {
  const [search, setSearch] = useState('')
  // The change waiting for confirmation.
  const [confirming, setConfirming] = useState<{
    userId: string
    makeAdmin: boolean
  } | null>(null)
  // Result of the last change, read out by screen readers.
  const [notice, setNotice] = useState<Notice | null>(null)
  const [saving, startSaving] = useTransition()

  const change = (account: StaffAccount, makeAdmin: boolean) => {
    startSaving(async () => {
      const result = await setAdmin(account.userId, makeAdmin)
      // The confirmation (and the focused button in it) goes away, so focus the
      // message about what happened once it's on the page
      flushSync(() => {
        setConfirming(null)
        if (!result.ok) {
          setNotice({ kind: 'failed', text: result.message })
          return
        }
        const name = accountName(account)
        setNotice({
          kind: 'done',
          text: makeAdmin
            ? `${name} is now an admin.`
            : `${name} is no longer an admin.`,
        })
        if (makeAdmin) setSearch('')
      })
      document.getElementById('staff-notice')?.focus()
    })
  }

  /** Closes the confirmation and puts focus back on the row's button. */
  const cancelChange = (account: StaffAccount) => {
    flushSync(() => setConfirming(null))
    document.getElementById(`admin-change-${account.userId}`)?.focus()
  }

  /** The confirmation that replaces a row's contents while it's pending. */
  const confirmRow = (account: StaffAccount, makeAdmin: boolean) => (
    <tr
      key={account.userId}
      className="border-b border-line bg-wash last:border-b-0"
    >
      <td colSpan={2} className={CELL}>
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5"
        >
          <span>
            {makeAdmin
              ? `Make ${accountName(account)} an admin? They’ll see every postdoc’s progress, manage events and resources, and can add or remove admins.`
              : `Remove admin access from ${accountName(account)}? They lose the staff pages right away.`}
          </span>
          <button
            type="button"
            onClick={() => change(account, makeAdmin)}
            disabled={saving}
            className={`${SMALL_BUTTON} ${BUSY} ${makeAdmin ? 'border-yale-blue bg-yale-blue text-paper' : 'border-late bg-late text-paper'}`}
          >
            {makeAdmin ? 'Make admin' : 'Remove admin'}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => cancelChange(account)}
            className={SMALL_CANCEL}
          >
            Cancel
          </button>
        </div>
      </td>
    </tr>
  )

  const isConfirming = (account: StaffAccount, makeAdmin: boolean) =>
    confirming?.userId === account.userId && confirming.makeAdmin === makeAdmin

  const heading = (
    <div className="mb-7 max-w-180">
      <h1 className="mb-2.5 text-h1 text-yale-blue">Staff</h1>
      <p className="max-w-[65ch] text-lede text-ink-2">
        Admins can see every postdoc’s progress, manage events and resources,
        and add or remove other admins. Changes take effect right away.
      </p>
    </div>
  )

  if (data === null)
    return (
      <>
        {heading}
        <p role="alert" className="font-semibold text-late">
          Couldn’t load accounts. Reload the page to try again.
        </p>
      </>
    )

  const admins = data.accounts.filter((a) => a.isAdmin).sort(byAccountName)
  const query = search.trim().toLowerCase()
  const matches = query
    ? data.accounts
        .filter(
          (a) =>
            !a.isAdmin &&
            (a.fullName.toLowerCase().includes(query) ||
              a.email.toLowerCase().includes(query)),
        )
        .sort(byAccountName)
    : []

  const nameCell = (account: StaffAccount) => (
    <th scope="row" className={CELL}>
      <span className="font-semibold">{accountName(account)}</span>
      {account.fullName && (
        <span className="block text-micro text-ink-2">{account.email}</span>
      )}
    </th>
  )

  return (
    <>
      {heading}

      <div role="status">
        {notice?.kind === 'done' && (
          <p
            id="staff-notice"
            tabIndex={-1}
            className="mb-5 rounded bg-tint px-4 py-3 text-small text-tint-ink"
          >
            {notice.text}
          </p>
        )}
      </div>
      <div role="alert">
        {notice?.kind === 'failed' && (
          <p
            id="staff-notice"
            tabIndex={-1}
            className="mb-5 rounded border-[1.5px] border-late bg-paper px-4 py-3 text-small font-semibold text-late"
          >
            {notice.text}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-2">
        <section aria-labelledby="admins-heading">
          <h2 id="admins-heading" className="mb-3 text-h3">
            Admins
          </h2>
          <TableScroll label="Admins">
            <table className="w-full border-collapse text-small">
              <caption className="sr-only">Admins</caption>
              <thead>
                <tr>
                  <TableHeader>Name</TableHeader>
                  <TableHeader>
                    <span className="sr-only">Actions</span>
                  </TableHeader>
                </tr>
              </thead>
              <tbody>
                {admins.map((account) =>
                  isConfirming(account, false) ? (
                    confirmRow(account, false)
                  ) : (
                    <tr key={account.userId} className={ROW}>
                      {nameCell(account)}
                      <td className={`${NO_WRAP} text-right`}>
                        {account.userId === data.me ? (
                          <span className="text-ink-2">You</span>
                        ) : (
                          <button
                            id={`admin-change-${account.userId}`}
                            type="button"
                            onClick={() =>
                              setConfirming({
                                userId: account.userId,
                                makeAdmin: false,
                              })
                            }
                            className={`${LINK_BUTTON} text-late`}
                          >
                            Remove admin
                            <span className="sr-only">
                              {' '}
                              from {accountName(account)}
                            </span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </TableScroll>
        </section>

        <section aria-labelledby="add-admin-heading">
          <h2 id="add-admin-heading" className="mb-3 text-h3">
            Add an admin
          </h2>
          <label
            htmlFor="staff-search"
            className="mb-1 block text-caption font-semibold"
          >
            Name or email
          </label>
          <input
            id="staff-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-describedby="staff-search-hint"
            className={INPUT}
          />
          <p
            id="staff-search-hint"
            className="mt-1.5 mb-4 text-small text-ink-2"
          >
            They need to have signed in once with their own account. Guest
            accounts can’t be admins.
          </p>
          {query &&
            (matches.length === 0 ? (
              <p className="text-small text-ink-2">
                No one who isn’t already an admin matches “{search.trim()}”.
              </p>
            ) : (
              <TableScroll label="Matching accounts">
                <table className="w-full border-collapse text-small">
                  <caption className="sr-only">Matching accounts</caption>
                  <tbody>
                    {matches.slice(0, MAX_MATCHES).map((account) =>
                      isConfirming(account, true) ? (
                        confirmRow(account, true)
                      ) : (
                        <tr key={account.userId} className={ROW}>
                          {nameCell(account)}
                          <td className={`${NO_WRAP} text-right`}>
                            <button
                              id={`admin-change-${account.userId}`}
                              type="button"
                              onClick={() =>
                                setConfirming({
                                  userId: account.userId,
                                  makeAdmin: true,
                                })
                              }
                              className={`${LINK_BUTTON} text-link`}
                            >
                              Make admin
                              <span className="sr-only">
                                : {accountName(account)}
                              </span>
                            </button>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
                {matches.length > MAX_MATCHES && (
                  <p className="border-t border-line px-3.5 py-3 text-small text-ink-2">
                    Showing {MAX_MATCHES} of {matches.length}. Type more of
                    their name or email to narrow it down.
                  </p>
                )}
              </TableScroll>
            ))}
        </section>
      </div>
    </>
  )
}

/* Features */

/** /admin/features: switches that show or hide parts of the site for everyone. */
export function FeaturesView({
  flags: savedFlags,
  loadError,
}: {
  flags: FeatureFlags
  /** Set when the flags couldn't be read; they show their fallbacks. */
  loadError: string | null
}) {
  const [flags, setFlags] = useState(savedFlags)
  const [pending, setPending] = useState<FeatureFlagId | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [, startSaving] = useTransition()

  const toggle = (id: FeatureFlagId, title: string) => {
    const enabled = !flags[id]
    // Show the change right away, and undo it if it doesn't save.
    setFlags((prev) => ({ ...prev, [id]: enabled }))
    setPending(id)
    startSaving(async () => {
      const result = await setFeatureFlag(id, enabled)
      setPending(null)
      if (!result.ok) {
        setFlags((prev) => ({ ...prev, [id]: !enabled }))
        setNotice({ kind: 'failed', text: result.message })
        return
      }
      setNotice({
        kind: 'done',
        text: `${title} is ${enabled ? 'on' : 'off'} for everyone.`,
      })
    })
  }

  return (
    <>
      <div className="mb-7 max-w-180">
        <h1 className="mb-2.5 text-h1 text-yale-blue">Features</h1>
        <p className="max-w-[65ch] text-lede text-ink-2">
          Show or hide parts of the site for every postdoc. Changes take effect
          right away, and turning a feature off never deletes anyone’s answers.
        </p>
      </div>

      {loadError && (
        <p role="alert" className="mb-5 rounded bg-wash px-4 py-3">
          Features couldn’t be loaded, so they show as they would by default:{' '}
          {loadError}
        </p>
      )}
      <div role="status">
        {notice?.kind === 'done' && (
          <p className="mb-5 rounded bg-tint px-4 py-3 text-small text-tint-ink">
            {notice.text}
          </p>
        )}
      </div>
      <div role="alert">
        {notice?.kind === 'failed' && (
          <p className="mb-5 rounded border-[1.5px] border-late bg-paper px-4 py-3 text-small font-semibold text-late">
            {notice.text}
          </p>
        )}
      </div>

      <section aria-labelledby="features-idp" className="max-w-180">
        <h2 id="features-idp" className="mb-3 text-h3">
          IDP builder
        </h2>
        <ul className="grid gap-3">
          {FEATURE_FLAGS.map((flag) => {
            const on = flags[flag.id]
            const descriptionId = `feature-${flag.id}-description`
            return (
              <li
                key={flag.id}
                className="flex items-start justify-between gap-5 rounded border border-card-line bg-paper p-4.5 shadow-card"
              >
                <div>
                  <p className="mb-1 font-semibold">{flag.title}</p>
                  <p
                    id={descriptionId}
                    className="max-w-[60ch] text-small text-pretty text-ink-2"
                  >
                    {flag.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={flag.title}
                  aria-describedby={descriptionId}
                  disabled={Boolean(loadError) || pending === flag.id}
                  onClick={() => toggle(flag.id, flag.title)}
                  className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 text-small font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span
                    aria-hidden="true"
                    className={`relative h-6 w-11 rounded-full border-[1.5px] transition-colors ${on ? 'border-yale-blue bg-yale-blue' : 'border-field-line bg-paper'}`}
                  >
                    <span
                      className={`absolute top-0.5 size-4 rounded-full transition-[left] ${on ? 'left-5.5 bg-paper' : 'left-0.5 bg-field-line'}`}
                    />
                  </span>
                  <span aria-hidden="true" className="w-7 text-left">
                    {on ? 'On' : 'Off'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}

/* Orientation */

/**
 * /admin/orientation: the Postdoc Orientation dates. Each postdoc's plan uses
 * the first one on or after their start date.
 */
export function OrientationView({
  sessions,
  today,
  loadError,
}: {
  /** Session dates, 'YYYY-MM-DD', soonest first. */
  sessions: string[]
  /** 'YYYY-MM-DD' in New Haven. */
  today: string
  /** Set when the dates couldn't be read. */
  loadError: string | null
}) {
  const [date, setDate] = useState('')
  const [dateError, setDateError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [saving, startSaving] = useTransition()
  const dateInput = useRef<HTMLInputElement>(null)

  const upcoming = sessions.filter((session) => session >= today)
  const past = sessions.filter((session) => session < today).reverse()

  /** Shows the outcome, and moves focus to it, e.g. from a removed date. */
  const report = (next: Notice) => {
    flushSync(() => setNotice(next))
    document.getElementById('orientation-notice')?.focus()
  }

  const add = (e: FormEvent) => {
    e.preventDefault()
    const error = !date
      ? 'Choose a date.'
      : sessions.includes(date)
        ? 'That date is already listed.'
        : null
    setDateError(error)
    if (error) {
      dateInput.current?.focus()
      return
    }
    setNotice(null)
    setAdding(true)
    startSaving(async () => {
      const result = await addOrientationSession(date)
      setAdding(false)
      if (!result.ok) {
        report({ kind: 'failed', text: result.message })
        return
      }
      setDate('')
      setNotice({
        kind: 'done',
        text: `Added ${formatDate(parseDate(date), true)}.`,
      })
    })
  }

  const remove = (session: string) => {
    setRemoving(session)
    setNotice(null)
    startSaving(async () => {
      const result = await removeOrientationSession(session)
      setRemoving(null)
      report(
        result.ok
          ? {
              kind: 'done',
              text: `Removed ${formatDate(parseDate(session), true)}. Postdocs matched to it now get the next session, if there is one.`,
            }
          : { kind: 'failed', text: result.message },
      )
    })
  }

  const list = (dates: string[], label: string) => (
    <ul aria-label={label} className="grid gap-2.5">
      {dates.map((session) => (
        <li
          key={session}
          className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 rounded border border-card-line bg-paper px-4.5 py-3 shadow-card"
        >
          <span className="font-semibold">
            <span className="sr-only">Orientation on </span>
            {formatDate(parseDate(session), true)}
          </span>
          <button
            type="button"
            onClick={() => remove(session)}
            disabled={saving}
            className={`${LINK_BUTTON} ${BUSY} min-h-11`}
          >
            {removing === session ? 'Removing…' : 'Remove'}
            <span className="sr-only">
              {' '}
              {formatDate(parseDate(session), true)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <div className="mb-7 max-w-180">
        <h1 className="mb-2.5 text-h1 text-yale-blue">Orientation</h1>
        <p className="max-w-[65ch] text-lede text-ink-2">
          List the dates of Postdoc Orientation. Each postdoc’s first-year plan
          shows the first session on or after their start date, and counts two
          workbook steps from it. Until there is one, their plan says “Date to
          be announced.”
        </p>
      </div>

      {loadError && (
        <p role="alert" className="mb-5 rounded bg-wash px-4 py-3">
          Orientation dates couldn’t be loaded: {loadError}
        </p>
      )}
      <div role="status">
        {notice?.kind === 'done' && (
          <p
            id="orientation-notice"
            tabIndex={-1}
            className="mb-5 rounded bg-tint px-4 py-3 text-small text-tint-ink"
          >
            {notice.text}
          </p>
        )}
      </div>
      <div role="alert">
        {notice?.kind === 'failed' && (
          <p
            id="orientation-notice"
            tabIndex={-1}
            className="mb-5 rounded border-[1.5px] border-late bg-paper px-4 py-3 text-small font-semibold text-late"
          >
            {notice.text}
          </p>
        )}
      </div>

      <div className="grid max-w-180 gap-8">
        <form
          noValidate
          onSubmit={add}
          aria-labelledby="orientation-add"
          className="rounded border border-card-line bg-paper p-4.5 shadow-card md:p-6"
        >
          <h2 id="orientation-add" className="mb-3 text-h3">
            Add a session
          </h2>
          <Field
            id="orientation-date"
            label="Date"
            error={dateError ?? undefined}
          >
            {(props) => (
              <input
                {...props}
                ref={dateInput}
                type="date"
                min="2000-01-01"
                max="2099-12-31"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${INPUT} max-w-60`}
              />
            )}
          </Field>
          <button
            type="submit"
            disabled={saving || Boolean(loadError)}
            className={`${PRIMARY_BUTTON} ${BUSY}`}
          >
            {adding ? 'Adding…' : 'Add date'}
          </button>
        </form>

        <section aria-labelledby="orientation-upcoming">
          <h2 id="orientation-upcoming" className="mb-3 text-h3">
            Upcoming
          </h2>
          {upcoming.length > 0 ? (
            list(upcoming, 'Upcoming sessions')
          ) : (
            <p className="text-ink-2">No upcoming sessions yet.</p>
          )}
        </section>

        {past.length > 0 && (
          <section aria-labelledby="orientation-past">
            <h2 id="orientation-past" className="mb-1 text-h3">
              Past
            </h2>
            <p className="mb-3 max-w-[65ch] text-small text-ink-2">
              Kept so postdocs who already went still see their dates. Most
              recent first.
            </p>
            {list(past, 'Past sessions')}
          </section>
        )}
      </div>
    </>
  )
}
