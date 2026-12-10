import type { Metadata } from 'next'

import { OrientationView } from '#/components/Admin'
import { todayInNewHaven } from '#/lib/dates'
import { getOrientationSessions } from '#/lib/orientation'

export const metadata: Metadata = {
  title: 'Orientation | Yale University',
}

// proxy.ts only lets admins into /admin, and saving checks again.
export default async function AdminOrientationPage() {
  const { sessions, error } = await getOrientationSessions()
  return (
    <OrientationView
      sessions={sessions}
      today={todayInNewHaven()}
      loadError={error}
    />
  )
}
