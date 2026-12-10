import type { EventCategory, EventStatus, PostdocEvent } from '#/data/events'
import { EVENT_CATEGORIES } from '#/data/events'
import { dateTimeInNewHaven } from '#/lib/dates'

// The admin Events form, checked the same way in the browser and in the
// Server Action that saves it.

/** What the admin Events form edits: an event without its id or status. */
export type EventForm = Omit<PostdocEvent, 'id' | 'category' | 'status'> & {
  category: EventCategory | ''
}
export type EventFormField = keyof EventForm
export type EventFormErrors = Partial<Record<EventFormField, string>>

export const BLANK_EVENT_FORM: EventForm = {
  title: '',
  date: '',
  start: '',
  end: '',
  location: '',
  category: '',
  host: 'Office of Postdoctoral Affairs',
  description: '',
  link: '',
}

const FIELDS = Object.keys(BLANK_EVENT_FORM) as EventFormField[]
const TIME = /^\d{2}:\d{2}$/

// The most characters the events table takes in each text field.
/** Title, location and organizer. */
const MAX_SHORT_TEXT = 200
/** Description and registration link. */
const MAX_LONG_TEXT = 2000

const tooLong = (value: string, max: number) => value.trim().length > max
const tooLongError = (max: number) =>
  `Use ${max.toLocaleString('en-US')} characters or fewer.`

export function isEventCategory(value: unknown): value is EventCategory {
  return typeof value === 'string' && Object.hasOwn(EVENT_CATEGORIES, value)
}

export function isEventStatus(value: unknown): value is EventStatus {
  return value === 'published' || value === 'draft'
}

/**
 * An EventForm from untrusted input (a Server Action's arguments), with text
 * trimmed. Anything that isn't a string becomes ''.
 */
export function cleanEventForm(input: unknown): EventForm {
  const record =
    typeof input === 'object' && input !== null
      ? (input as Record<string, unknown>)
      : {}
  const form = {} as Record<EventFormField, string>
  for (const key of FIELDS) {
    const value = record[key]
    form[key] = typeof value === 'string' ? value.trim() : ''
  }
  return form as EventForm
}

/**
 * Whether the event has ended at `moment`: its date and end time (or the
 * midnight after its date, with no end time) have passed in New Haven. Same
 * rule as the job in supabase/migrations/20261207000000_delete_past_events.sql
 * that deletes published events once they're over.
 */
export function isEventOver(
  event: Pick<EventForm, 'date' | 'end'>,
  moment: Date,
): boolean {
  // Both are 'YYYY-MM-DD HH:MM', which sorts in time order. Over from the
  // minute it ends on, since the job compares to the second.
  return `${event.date} ${event.end || '24:00'}` <= dateTimeInNewHaven(moment)
}

/**
 * What's wrong with the form, by field, to save it as `status`. Empty when it
 * can be saved.
 */
export function validateEvent(
  form: EventForm,
  status: EventStatus,
): EventFormErrors {
  // In the order of the form, so the first error is the first one focused.
  const errors: EventFormErrors = {}
  if (!form.title.trim()) errors.title = 'Add a title.'
  else if (tooLong(form.title, MAX_SHORT_TEXT))
    errors.title = tooLongError(MAX_SHORT_TEXT)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) errors.date = 'Choose a date.'
  // The cleanup job would delete it within 15 minutes, so a typo in the year
  // would make it vanish. A draft can have any date.
  else if (status === 'published' && isEventOver(form, new Date()))
    errors.date =
      'This event is already over. Check the date and times, or save it as a draft.'
  if (!TIME.test(form.start)) errors.start = 'Add a start time.'
  if (form.end && !TIME.test(form.end)) errors.end = 'Use a time like 1:00 pm.'
  else if (form.start && form.end && form.end <= form.start)
    errors.end = 'End time must be after the start time.'
  if (tooLong(form.location, MAX_SHORT_TEXT))
    errors.location = tooLongError(MAX_SHORT_TEXT)
  if (!isEventCategory(form.category))
    errors.category = 'Choose a category so postdocs can filter for it.'
  if (tooLong(form.host, MAX_SHORT_TEXT))
    errors.host = tooLongError(MAX_SHORT_TEXT)
  if (tooLong(form.description, MAX_LONG_TEXT))
    errors.description = tooLongError(MAX_LONG_TEXT)
  if (form.link.trim() && !/^https:\/\/\S+\.\S+/.test(form.link.trim()))
    errors.link = 'Use a full link that starts with https://'
  else if (tooLong(form.link, MAX_LONG_TEXT))
    errors.link = tooLongError(MAX_LONG_TEXT)
  return errors
}
