import type { Metadata } from 'next'

import { Checklist } from '#/components/Checklist'
import { ChecklistUnavailable } from '#/components/ChecklistUnavailable'
import { todayInNewHaven } from '#/lib/dates'
import { loadMyChecklist } from '#/lib/supabase/progress'

export const metadata: Metadata = {
  title: 'Onboarding checklist | Yale University',
}

export default async function ChecklistPage() {
  // Sends postdocs who haven't added their appointment yet to Settings.
  const result = await loadMyChecklist()
  if (result.kind !== 'ready') {
    return (
      <ChecklistUnavailable
        heading="Onboarding checklist"
        reason={result.kind}
      />
    )
  }
  return <Checklist {...result.checklist} today={todayInNewHaven()} />
}
