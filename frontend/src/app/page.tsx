import { ChecklistUnavailable } from '#/components/ChecklistUnavailable'
import { Home } from '#/components/Home'
import { statusFromAnswers, workbookProgress } from '#/data/workbook'
import { getCurrentUser, isAdmin } from '#/lib/auth'
import { todayInNewHaven } from '#/lib/dates'
import { upcomingEvents } from '#/lib/supabase/events'
import { loadMyChecklist } from '#/lib/supabase/progress'
import { getAnswers } from '#/lib/workbook'

export default async function HomePage() {
  // Reading the session cookie renders this on each request, so "today" isn't
  // the day the site was built. proxy.ts sends signed-out visitors to /login,
  // and loadMyChecklist sends postdocs without an appointment to Settings.
  const [user, result, events, workbook, admin] = await Promise.all([
    getCurrentUser(),
    loadMyChecklist(),
    upcomingEvents(3),
    getAnswers(),
    isAdmin(),
  ])
  const name = user?.firstName ?? 'Guest'
  if (result.kind !== 'ready') {
    return (
      <ChecklistUnavailable heading={`Welcome, ${name}`} reason={result.kind} />
    )
  }
  return (
    <Home
      name={name}
      today={todayInNewHaven()}
      checklist={result.checklist}
      events={events}
      workbook={
        workbook.error
          ? null
          : workbookProgress(statusFromAnswers(workbook.answers))
      }
      isAdmin={admin}
    />
  )
}
