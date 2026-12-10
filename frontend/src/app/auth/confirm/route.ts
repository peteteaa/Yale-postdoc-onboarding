import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

import { emailLinkNext, isEmailLinkType } from '#/lib/email-links'
import { safeNextPath } from '#/lib/paths'
import { createClient } from '#/lib/supabase/server'

/**
 * Where the links in set-your-password and confirm-your-account emails land.
 *
 * Links in the form
 * `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery` (`type=email`
 * in the confirm-signup template) work on any device. They go on to
 * /auth/continue, which only uses the token when they press Continue, so a
 * mail scanner opening the link first doesn't use it up. `{{ .RedirectTo }}`
 * is the `/auth/confirm?next=…` address the app asked for; `{{ .SiteURL }}`
 * won't do, since the project's Site URL is localhost.
 *
 * Supabase's default templates link with `?code=` instead. That's used here
 * straight away, and only works in the browser that asked for the email.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  const code = params.get('code')

  if (tokenHash && isEmailLinkType(type)) {
    const url = new URL('/auth/continue', request.url)
    url.searchParams.set('token_hash', tokenHash)
    url.searchParams.set('type', type)
    url.searchParams.set('next', emailLinkNext(params.get('next'), type))
    redirect(url.pathname + url.search)
  }

  let failure: string
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) redirect(safeNextPath(params.get('next')))
    // Opened in a different browser from the one that asked for the email.
    // It hasn't expired, so don't say it has.
    if (error.code === 'pkce_code_verifier_not_found') {
      redirect('/login?error=other-browser')
    }
    failure = `${error.code ?? error.name}: ${error.message}`
  } else {
    // An expired or used link (Supabase sends us here with ?error=), or a kind
    // of link the app doesn't send.
    failure = params.get('error_description') ?? 'no usable code or token'
  }
  console.error(`Email link failed (${failure})`)
  redirect('/login?error=link')
}
