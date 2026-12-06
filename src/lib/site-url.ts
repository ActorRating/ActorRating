/**
 * Canonical public site origin for absolute redirects/URLs.
 *
 * Behind Coolify/Traefik, `req.url` / `nextUrl` can be the internal bind
 * address (e.g. https://0.0.0.0:3000). Never use those as redirect bases.
 */
const FALLBACK_ORIGIN = "https://actorrating.com"

export function getPublicSiteOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    FALLBACK_ORIGIN
  return raw.trim().replace(/\/$/, "") || FALLBACK_ORIGIN
}

/** Absolute URL on the public site (path must be absolute, e.g. `/` or `/auth/signin`). */
export function publicSiteUrl(path: string): URL {
  return new URL(path, `${getPublicSiteOrigin()}/`)
}
