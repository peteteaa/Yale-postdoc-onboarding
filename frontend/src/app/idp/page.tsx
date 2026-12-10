import type { Metadata } from 'next'

import { IdpBuilder } from '#/components/IdpBuilder'
import type { IdpStage } from '#/data/idp'
import { getCurrentUser } from '#/lib/auth'
import { getFeatureFlags } from '#/lib/features'
import { getIdpAnswers } from '#/lib/idp'

export const metadata: Metadata = {
  title: 'IDP builder | Yale University',
}

type Props = { searchParams: Promise<{ part?: string | string[] }> }

export default async function IdpPage({ searchParams }: Props) {
  const { part } = await searchParams
  // proxy.ts has already sent signed-out visitors to /login
  const [user, saved, features] = await Promise.all([
    getCurrentUser(),
    getIdpAnswers(),
    getFeatureFlags(),
  ])
  // OPA staff can hide the 6-month and annual IDPs on /admin/features.
  const stages: IdpStage[] = [
    'initial',
    ...(features.flags.idp_six_month ? (['six-month'] as const) : []),
    ...(features.flags.idp_annual ? (['annual'] as const) : []),
  ]
  // Start the name field with their full name. `user.name` falls back to their
  // email or "Signed in" when we don't have one.
  const name =
    user &&
    !user.isGuest &&
    user.email !== user.name &&
    user.name !== 'Signed in'
      ? user.name
      : ''

  return (
    <IdpBuilder
      userId={saved.userId}
      savedAnswers={saved.answers}
      loadError={Boolean(saved.error)}
      defaultName={name}
      stages={stages}
      partId={typeof part === 'string' ? part : undefined}
    />
  )
}
