import { safeNextPath, SET_PASSWORD_PAGE } from '#/lib/paths'

// The links in the emails the app sends: set your password (recovery), and
// confirm your account (email, or signup in older templates).

const LINK_TYPES = ['recovery', 'email', 'signup'] as const
export type EmailLinkType = (typeof LINK_TYPES)[number]

export function isEmailLinkType(value: unknown): value is EmailLinkType {
  return LINK_TYPES.includes(value as EmailLinkType)
}

/**
 * Where an email link goes once it's used: its `next`, or for a
 * set-your-password link without one, the page that asks for the password.
 */
export function emailLinkNext(next: unknown, type: EmailLinkType): string {
  if (typeof next === 'string' && next) return safeNextPath(next)
  return type === 'recovery' ? SET_PASSWORD_PAGE : '/'
}
