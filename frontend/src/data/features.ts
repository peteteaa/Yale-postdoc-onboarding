// Feature flags OPA staff can switch on /admin/features. Stored in the
// feature_flags table (supabase/migrations/20261207120000_feature_flags.sql).

export type FeatureFlagId = 'idp_six_month' | 'idp_annual'

export const FEATURE_FLAGS: {
  id: FeatureFlagId
  title: string
  description: string
  /** Used until the table can be read, e.g. before the migration has run. */
  fallback: boolean
}[] = [
  {
    id: 'idp_six_month',
    title: '6-Month IDP',
    description:
      'Shows the 6-month IDP pages and PDF in the IDP builder. Turned off, postdocs only see the 3-month IDP and any other IDP that’s on. Their answers are kept.',
    fallback: true,
  },
  {
    id: 'idp_annual',
    title: 'Annual IDP',
    description:
      'Shows the Annual IDP pages and PDF in the IDP builder. Turned off, postdocs only see the 3-month IDP and any other IDP that’s on. Their answers are kept.',
    fallback: true,
  },
]

export type FeatureFlags = Record<FeatureFlagId, boolean>

export const isFeatureFlagId = (id: unknown): id is FeatureFlagId =>
  FEATURE_FLAGS.some((flag) => flag.id === id)
