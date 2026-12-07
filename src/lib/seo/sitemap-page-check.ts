/** Shared HTML inspection for sitemap URL checks (scripts + unit tests). */

function normalizeUrl(u: string): string {
  try {
    const url = new URL(u)
    url.hash = ""
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.replace(/\/+$/, "")
    }
    return url.toString()
  } catch {
    return u.replace(/\/$/, "")
  }
}

function urlsMatch(a: string, b: string): boolean {
  return normalizeUrl(a) === normalizeUrl(b)
}

/**
 * Parse robots + canonical from HTML.
 * A sitemap URL must not have noindex and must self-canonicalize.
 */
export function inspectHtmlForSitemapCheck(
  html: string,
  pageUrl: string,
): { noindex: boolean; canonical: string | null; selfCanonical: boolean } {
  const robotsTags = [
    ...html.matchAll(
      /<meta[^>]*name=["']robots["'][^>]*content=["']([^"']*)["'][^>]*>/gi,
    ),
    ...html.matchAll(
      /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']robots["'][^>]*>/gi,
    ),
  ]
  const robotsContent = robotsTags.map((m) => m[1].toLowerCase()).join(",")
  const noindex = /\bnoindex\b/.test(robotsContent)

  const canonicalMatch =
    html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i) ||
    html.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i)
  const canonical = canonicalMatch?.[1]?.trim() ?? null
  const selfCanonical = canonical != null && urlsMatch(canonical, pageUrl)

  return { noindex, canonical, selfCanonical }
}

/** Filenames allowed in /sitemap.xml after indexable-only hygiene. */
export const SITEMAP_INDEX_ALLOWED_CHILD_RE =
  /^(priority\.xml|performances-\d+\.xml|lists\.xml|stories\.xml|news\.xml|static\.xml)$/

export function isAllowedSitemapIndexChild(filename: string): boolean {
  return SITEMAP_INDEX_ALLOWED_CHILD_RE.test(filename)
}
