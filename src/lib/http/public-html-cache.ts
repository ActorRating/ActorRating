/**
 * Short CDN/HTML cache for anonymous public pages (lists, stories, hubs, rate).
 * Signed-in session cookies must not share that cache.
 */

export const PUBLIC_HTML_REVALIDATE_SECONDS = 60

/** Coolify/CDN-friendly anonymous HTML. */
export const ANON_PUBLIC_HTML_CACHE_CONTROL =
  `public, s-maxage=${PUBLIC_HTML_REVALIDATE_SECONDS}, stale-while-revalidate=300`

export const SIGNED_IN_HTML_CACHE_CONTROL =
  "private, no-store, max-age=0, must-revalidate"

const SESSION_COOKIE_NAMES = [
  "__Secure-authjs.session-token",
  "authjs.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.session-token",
] as const

export function hasSessionCookie(cookies: {
  get: (name: string) => { value: string } | undefined
}): boolean {
  return SESSION_COOKIE_NAMES.some((name) => Boolean(cookies.get(name)?.value))
}

/**
 * Public HTML templates that should carry short s-maxage for anonymous traffic.
 * /stories/[slug] and /news are editorial; include stories index + list pages + hubs + rate pairs.
 */
export function isPublicHtmlCachePath(pathname: string): boolean {
  if (pathname === "/lists" || pathname === "/stories") return true
  if (pathname.startsWith("/lists/")) return true
  if (pathname.startsWith("/stories/")) return true
  if (/^\/movies\/[^/]+\/best-performances\/?$/.test(pathname)) return true
  // /rate/{movie}/{actor} — not the /rate index hub
  if (/^\/rate\/[^/]+\/[^/]+\/?$/.test(pathname)) return true
  return false
}
