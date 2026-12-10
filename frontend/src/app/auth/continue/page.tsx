import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { finishEmailLink } from '#/app/auth/continue/actions'
import { PRIMARY_BUTTON } from '#/components/Form'
import { isEmailLinkType } from '#/lib/email-links'

export const metadata: Metadata = {
  title: 'Continue | Yale University',
}

/**
 * Where /auth/confirm sends the links in our emails. The token is only used
 * when they press Continue: mail scanners open links before people do, and
 * would use it up, but they don't press buttons.
 */
export default async function ContinuePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { token_hash: tokenHash, type, next } = await searchParams
  if (typeof tokenHash !== 'string' || !isEmailLinkType(type)) {
    redirect('/login?error=link')
  }
  const recovery = type === 'recovery'

  return (
    <main className="mx-auto max-w-page px-4 pt-6 pb-12 md:px-10 md:pt-10 md:pb-18">
      <section className="max-w-115 rounded border border-card-line bg-paper p-4.5 shadow-card md:p-6">
        <h1 className="mb-2.5 text-signin-title text-yale-blue">
          {recovery ? 'Choose your password' : 'Confirm your account'}
        </h1>
        <p className="mb-5 text-ink-2">
          {recovery
            ? 'Continue to sign in and choose a password.'
            : 'Continue to confirm your email and sign in.'}
        </p>
        <form action={finishEmailLink}>
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={type} />
          <input
            type="hidden"
            name="next"
            value={typeof next === 'string' ? next : ''}
          />
          <button type="submit" className={PRIMARY_BUTTON}>
            Continue
          </button>
        </form>
      </section>
    </main>
  )
}
