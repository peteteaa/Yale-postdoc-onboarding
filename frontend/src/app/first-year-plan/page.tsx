import type { Metadata } from 'next'

import { ChecklistUnavailable } from '#/components/ChecklistUnavailable'
import { FirstYearPlan } from '#/components/FirstYearPlan'
import { PLAN_WORKBOOK_REFS } from '#/data/firstYearPlan'
import { workbookHref } from '#/data/workbook'
import { todayInNewHaven } from '#/lib/dates'
import { loadMyChecklist } from '#/lib/supabase/progress'

export const metadata: Metadata = {
  title: 'My first-year plan | Yale University',
}

export default async function FirstYearPlanPage() {
  // Reading the session cookie renders this on each request, so "today" isn't
  // the day the site was built. proxy.ts sends signed-out visitors to /login,
  // and loadMyChecklist sends postdocs without an appointment to Settings.
  const result = await loadMyChecklist()
  if (result.kind !== 'ready')
    return (
      <ChecklistUnavailable heading="My first-year plan" reason={result.kind} />
    )
  // Each workbook number's section page, found here so the workbook's content
  // isn't sent to the browser. workbookHref throws for a number the workbook
  // doesn't have, so a typo in the plan fails instead of linking nowhere.
  const workbookHrefs = Object.fromEntries(
    PLAN_WORKBOOK_REFS.map((ref) => [ref, workbookHref(ref)]),
  )
  return (
    <FirstYearPlan
      today={todayInNewHaven()}
      checklist={result.checklist}
      workbookHrefs={workbookHrefs}
    />
  )
}
