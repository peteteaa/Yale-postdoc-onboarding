import type { Metadata } from 'next'

import { FeaturesView } from '#/components/Admin'
import { getFeatureFlags } from '#/lib/features'

export const metadata: Metadata = {
  title: 'Features | Yale University',
}

// proxy.ts only lets admins into /admin, and saving checks again.
export default async function AdminFeaturesPage() {
  const { flags, error } = await getFeatureFlags()
  return <FeaturesView flags={flags} loadError={error} />
}
