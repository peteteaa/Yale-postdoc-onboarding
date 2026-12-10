'use server'

import { redirect } from 'next/navigation'

import { emailLinkNext, isEmailLinkType } from '#/lib/email-links'
import { createClient } from '#/lib/supabase/server'

/**
 * /auth/continue: uses the email link's token, which signs them in, then goes
 * on to the link's `next`.
 */
export async function finishEmailLink(formData: FormData) {
  const tokenHash = formData.get('token_hash')
  const type = formData.get('type')
  if (typeof tokenHash !== 'string' || !tokenHash || !isEmailLinkType(type)) {
    redirect('/login?error=link')
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  })
  if (error) {
    console.error(
      `Email link failed (${error.code ?? error.name}: ${error.message})`,
    )
    redirect('/login?error=link')
  }
  redirect(emailLinkNext(formData.get('next'), type))
}
