/** Where a set-your-password link goes: Settings, which then asks for the password. */
export const SET_PASSWORD_PAGE = '/settings?set-password=1'

/**
 * Where to send someone after they sign in. Only paths on this site are
 * allowed, so a crafted `?next=https://evil.example` link can't redirect
 * people off it.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/'
  // "//host" and "/\host" are treated as other sites by browsers.
  if (next.startsWith('//') || next.startsWith('/\\')) return '/'
  return next
}
