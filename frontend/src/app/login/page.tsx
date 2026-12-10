import type { Metadata } from 'next'

import type { LinkError } from '#/components/LoginForm'
import { LoginForm } from '#/components/LoginForm'
import { safeNextPath } from '#/lib/paths'

export const metadata: Metadata = {
  title: 'Sign in | Yale University',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { next, error } = await searchParams
  // Set by /auth/confirm
  const linkError: LinkError | null =
    error === 'link'
      ? 'expired'
      : error === 'other-browser'
        ? 'other-browser'
        : null
  return <LoginForm next={safeNextPath(next)} linkError={linkError} />
}
