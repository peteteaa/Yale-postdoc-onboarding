import type { EmailOtpType } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

import { safeNextPath, SET_PASSWORD_PAGE } from '#/lib/paths'
import { createClient } from '#/lib/supabase/server'

/**
 * Where the links in set-your-password and confirm-your-account emails land.
 * Finishes signing in, then goes on to `next`.
 *
 * Supabase's default email templates link with `?code=`, which only works in
 * the browser that asked for the email. Links in the form
 * `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery` (`type=email`
 * in the confirm-signup template) work on any device. `{{ .RedirectTo }}` is
 * the `/auth/confirm?next=…` address the app asked for; `{{ .SiteURL }}` won't
 * do, since the project's Site URL is localhost.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const code = params.get('code')
  const tokenHash = params.get('token_hash')
  const type = params.get('type') as EmailOtpType | null
  // A set-your-password link without `next` still asks for the password.
  const next = safeNextPath(
    params.get('next') ?? (type === 'recovery' ? SET_PASSWORD_PAGE : null),
  )

  const supabase = await createClient()
  let failure: string | null
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    // A `?code=` link opened in a different browser from the one that asked
    // for the email. It hasn't expired, so don't say it has.
    if (error?.code === 'pkce_code_verifier_not_found') {
      redirect('/login?error=other-browser')
    }
    failure = error && `${error.code ?? error.name}: ${error.message}`
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    })
    failure = error && `${error.code ?? error.name}: ${error.message}`
  } else {
    // An expired or used link: Supabase sends us here with ?error=
    failure = params.get('error_description') ?? 'no code or token in the link'
  }

  if (failure) {
    console.error(`Email link failed (${failure})`)
    redirect('/login?error=link')
  }
  redirect(next)
}
