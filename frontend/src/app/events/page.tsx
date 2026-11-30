import type { Metadata } from 'next'

import { Events } from '#/components/Events'
import { isAdmin } from '#/lib/auth'
import { upcomingEvents } from '#/lib/supabase/events'

export const metadata: Metadata = {
  title: 'Events & programs | Yale University',
}

export default async function EventsPage() {
  // proxy.ts has already sent signed-out visitors to /login. Reading the
  // session renders this on each request, so "upcoming" counts from today.
  const [admin, events] = await Promise.all([isAdmin(), upcomingEvents()])
  return <Events events={events} isAdmin={admin} />
}
