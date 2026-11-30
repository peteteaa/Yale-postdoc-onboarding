import type { Metadata } from 'next'

import { OverviewView } from '#/components/Admin'
import { todayInNewHaven } from '#/lib/dates'
import { loadCompletionOverview } from '#/lib/supabase/progress'

export const metadata: Metadata = {
  title: 'Completion overview | Yale University',
}

export default async function OverviewPage() {
  const overview = await loadCompletionOverview()
  return <OverviewView overview={overview} today={todayInNewHaven()} />
}
