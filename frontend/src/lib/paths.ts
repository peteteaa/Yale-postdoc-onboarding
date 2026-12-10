/** Where a set-your-password link goes: Settings, which then asks for the password. */
export const SET_PASSWORD_PAGE = '/settings?set-password=1'

/** Stands in for this site's address when checking a path. */
const SITE = 'https://site.invalid'

/**
 * Where to send someone after they sign in. Only paths on this site are
 * allowed, so a crafted `?next=https://evil.example` link can't redirect
 * people off it. The path is read the way browsers read it, so tricks like
 * "//host", "/\\host" or a tab in "/\t/host" (all another site to a browser)
 * fall back to the home page too.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/'
  try {
    const url = new URL(next, SITE)
    if (url.origin !== SITE) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}
