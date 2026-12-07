import type { Metadata } from 'next'

import { OverviewView } from '#/components/Admin'
import { todayInNewHaven } from '#/lib/dates'
import { loadCompletionOverview } from '#/lib/supabase/progress'

export const metadata: Metadata = {
  title: 'Completion overview | Yale University',
}

type Props = { searchParams: Promise<{ deleted?: string | string[] }> }

export default async function OverviewPage({ searchParams }: Props) {
  const [overview, { deleted }] = await Promise.all([
    loadCompletionOverview(),
    searchParams,
  ])
  return (
    <OverviewView
      overview={overview}
      today={todayInNewHaven()}
      // Set by a postdoc's page after deleting them: their name.
      deleted={typeof deleted === 'string' ? deleted.slice(0, 200) : null}
    />
  )
}
