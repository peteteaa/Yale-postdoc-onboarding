'use server'

import { isFeatureFlagId } from '#/data/features'
import { isAdmin } from '#/lib/auth'
import { createClient } from '#/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type FeatureActionResult = { ok: true } | { ok: false; message: string }

/**
 * /admin/features: turns a feature on or off for everyone. Checked here as
 * well as by row-level security: Server Actions can be called directly.
 */
export async function setFeatureFlag(
  id: unknown,
  enabled: unknown,
): Promise<FeatureActionResult> {
  const supabase = await createClient()
  if (!(await isAdmin(supabase))) {
    return { ok: false, message: 'Only OPA staff can change features.' }
  }
  if (!isFeatureFlagId(id) || typeof enabled !== 'boolean') {
    return { ok: false, message: 'Couldn’t change that feature. Try again.' }
  }

  const { data, error } = await supabase
    .from('feature_flags')
    .update({ enabled })
    .eq('id', id)
    .select('id')
  if (error || data.length === 0) {
    console.error('Changing a feature flag failed:', error ?? 'no row')
    return { ok: false, message: 'That didn’t save. Try again.' }
  }

  revalidatePath('/idp')
  revalidatePath('/admin/features')
  return { ok: true }
}
