import type { FeatureFlagId, FeatureFlags } from '#/data/features'
import { FEATURE_FLAGS, isFeatureFlagId } from '#/data/features'
import { createClient } from '#/lib/supabase/server'

/**
 * Whether each feature is on. Flags that can't be read keep their fallback,
 * and `error` is set (for example, before the migration has been run).
 */
export async function getFeatureFlags(): Promise<{
  flags: FeatureFlags
  error: string | null
}> {
  const flags = Object.fromEntries(
    FEATURE_FLAGS.map((flag) => [flag.id, flag.fallback]),
  ) as FeatureFlags

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('feature_flags')
    .select('id, enabled')
    .overrideTypes<
      { id: FeatureFlagId; enabled: boolean }[],
      { merge: false }
    >()
  if (error) {
    console.error('Loading feature flags failed:', error)
    return { flags, error: error.message }
  }
  for (const row of data)
    if (isFeatureFlagId(row.id)) flags[row.id] = row.enabled
  return { flags, error: null }
}
