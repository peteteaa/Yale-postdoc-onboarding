'use client'

import { FilterButtons } from '#/components/FilterButtons'
import { LINK_BUTTON } from '#/components/Form'
import { Pill } from '#/components/Pill'
import type { EventCategory, PostdocEvent } from '#/data/events'
import { EVENT_CATEGORIES } from '#/data/events'
import { formatMonth, formatTimeRange, parseDate } from '#/lib/dates'
import Link from 'next/link'
import { useState } from 'react'

type CategoryFilter = EventCategory | 'all'

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(Object.entries(EVENT_CATEGORIES) as [EventCategory, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
]

const DAY_PARTS = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  weekday: 'short',
  timeZone: 'UTC',
})

/** For the date block beside each event: "Oct", "14", "Wed". */
function dayParts(date: Date) {
  const parts = DAY_PARTS.formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  return { month: part('month'), day: part('day'), weekday: part('weekday') }
}

/** Events in date order, split into calendar months. */
function byMonth(events: PostdocEvent[]) {
  const months: { key: string; label: string; events: PostdocEvent[] }[] = []
  for (const event of events) {
    const key = event.date.slice(0, 7)
    const last = months.at(-1)
    if (last?.key === key) last.events.push(event)
    else
      months.push({
        key,
        label: formatMonth(parseDate(event.date)),
        events: [event],
      })
  }
  return months
}

/**
 * The postdoc Events & programs page: upcoming published events by month,
 * with a category filter. Staff add and edit them on /admin/events.
 */
export function Events({
  events,
  isAdmin,
}: {
  /** Upcoming published events, soonest first. null if they didn't load. */
  events: PostdocEvent[] | null
  /** Shows a link to the staff Events page. */
  isAdmin: boolean
}) {
  const [category, setCategory] = useState<CategoryFilter>('all')
  const shown = (events ?? []).filter(
    (event) => category === 'all' || event.category === category,
  )

  return (
    <main className="mx-auto max-w-page px-4 pt-6 pb-12 md:px-10 md:pt-10 md:pb-18">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-195">
          <h1 className="mb-2.5 text-h1 text-yale-blue">
            Events &amp; programs
          </h1>
          <p className="max-w-[65ch] text-lede text-pretty text-ink-2">
            Upcoming events from OPA, OISS, YPA, YBPA and other Yale offices.
            You register on each organizer’s page.
          </p>
        </div>
        {isAdmin && (
          <Link
            href="/admin/events"
            className="font-semibold text-link underline underline-offset-3"
          >
            Manage events
          </Link>
        )}
      </div>

      {events === null ? (
        <p role="alert" className="rounded bg-wash px-4 py-3">
          Events couldn’t be loaded right now. Reload the page to try again.
        </p>
      ) : (
        <>
          <div className="mb-7">
            <FilterButtons
              label="Show events"
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={setCategory}
            />
          </div>

          <div role="status" className="sr-only">
            {category === 'all'
              ? ''
              : `${shown.length} ${shown.length === 1 ? 'event' : 'events'} shown`}
          </div>

          {byMonth(shown).map((month) => (
            <section
              key={month.key}
              aria-labelledby={`month-${month.key}`}
              className="mb-7.5"
            >
              <h2
                id={`month-${month.key}`}
                className="border-b-2 border-ink pb-2 text-h2"
              >
                {month.label}
              </h2>
              <ol>
                {month.events.map((event) => (
                  <EventItem key={event.id} event={event} />
                ))}
              </ol>
            </section>
          ))}

          {shown.length === 0 &&
            (category === 'all' ? (
              <p className="rounded bg-wash px-4 py-3">
                No upcoming events yet.
              </p>
            ) : (
              <p className="rounded bg-wash px-4 py-3">
                No upcoming {EVENT_CATEGORIES[category].toLowerCase()} events.{' '}
                <button
                  type="button"
                  onClick={() => setCategory('all')}
                  className={`${LINK_BUTTON} text-link`}
                >
                  Show all categories
                </button>
              </p>
            ))}
        </>
      )}
    </main>
  )
}

function EventItem({ event }: { event: PostdocEvent }) {
  const { month, day, weekday } = dayParts(parseDate(event.date))
  const details = [
    formatTimeRange(event.start, event.end),
    event.location,
    event.host,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-4 border-b border-line py-5.5 md:gap-5.5">
      <time
        dateTime={event.date}
        className="grid content-start justify-items-center rounded bg-tint pt-2.5 pb-2.25 text-center text-tint-ink"
      >
        <span className="text-label font-semibold tracking-label uppercase">
          {month}
        </span>
        <span className="font-serif text-h2">{day}</span>
        <span className="text-micro">{weekday}</span>
      </time>
      <div>
        <h3 className="mb-1 text-h3">{event.title}</h3>
        <p className="mb-2 text-small text-ink-2">{details}</p>
        {event.description && (
          <p className="mb-3 max-w-[65ch] text-pretty">{event.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-x-4.5 gap-y-2.5">
          <Pill>{EVENT_CATEGORIES[event.category]}</Pill>
          {event.link ? (
            <a
              href={event.link}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold"
            >
              Register
              <span aria-hidden="true"> ↗</span>
              <span className="sr-only">
                {' '}
                for {event.title} (opens in a new tab)
              </span>
            </a>
          ) : (
            <span className="text-small text-ink-2">
              No registration needed
            </span>
          )}
        </div>
      </div>
    </li>
  )
}
