/**
 * Paths that negotiate Markdown vs HTML via Accept.
 * Keep this list tight — parallel P1 work owns other surfaces.
 */

const BEST_PERFORMANCES =
  /^\/movies\/[^/]+\/best-performances\/?$/

/**
 * First path segments that map to real App Router / pages routes.
 * Used so Accept: text/markdown does not Markdown-404 live HTML pages
 * like /news, /discover, /stories.
 *
 * Keep in sync with top-level folders under src/app (and pages/ if any).
 */
const KNOWN_APP_SEGMENTS = new Set([
  "about",
  "actors",
  "admin",
  "auth",
  "contact",
  "craft",
  "dashboard",
  "directors",
  "discover",
  "faceoff",
  "forum",
  "genres",
  "i",
  "kvkk",
  "leaderboard",
  "lists",
  "login",
  "methodology",
  "movies",
  "news",
  "onboarding",
  "performance-of-the-week",
  "performances",
  "post-auth",
  "privacy",
  "privacy-tr",
  "profile",
  "r",
  "rate",
  "rating-success",
  "s",
  "search",
  "stories",
  "terms",
  "test-optimized",
  "test-sliders",
  "test-star-score",
  "u",
])

/** Normalize pathname: strip trailing slash except for root. */
export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") return "/"
  return pathname.replace(/\/+$/, "") || "/"
}

/** Routes that return Markdown when Accept prefers text/markdown. */
export function isMarkdownNegotiatedPath(pathname: string): boolean {
  const path = normalizePathname(pathname)
  if (path === "/") return true
  if (path === "/lists") return true
  if (path.startsWith("/lists/")) return true
  if (path === "/methodology") return true
  if (path === "/about") return true
  if (BEST_PERFORMANCES.test(path)) return true
  return false
}

/**
 * True when the path is under a known app segment (or `/`).
 * Nested misses under these segments still render the HTML not-found page.
 */
export function isKnownAppPath(pathname: string): boolean {
  const path = normalizePathname(pathname)
  if (path === "/") return true
  const first = path.split("/").filter(Boolean)[0]
  if (!first) return true
  return KNOWN_APP_SEGMENTS.has(first)
}

/**
 * Public files under /public (llms.txt, images, etc.). Leave them alone when
 * Accept is markdown so we do not 404 a real static asset.
 */
export function isProbablyStaticAsset(pathname: string): boolean {
  const last = pathname.split("/").filter(Boolean).pop() || ""
  return last.includes(".")
}

/** Extract movie slug from /movies/{slug}/best-performances. */
export function bestPerformancesSlug(pathname: string): string | null {
  const path = normalizePathname(pathname)
  const match = path.match(/^\/movies\/([^/]+)\/best-performances$/)
  return match?.[1] ?? null
}
