import NextAuth from "next-auth"
import { authConfig } from "./src/auth.config"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { shouldRewriteToAgentMarkdown } from "./src/lib/markdown-for-agents/negotiate"
import {
  isMarkdownNegotiatedPath,
  normalizePathname,
} from "./src/lib/markdown-for-agents/paths"
import { publicSiteUrl } from "./src/lib/site-url"
import {
  ANON_PUBLIC_HTML_CACHE_CONTROL,
  hasSessionCookie,
  isPublicHtmlCachePath,
  SIGNED_IN_HTML_CACHE_CONTROL,
} from "./src/lib/http/public-html-cache"
import { isLegacyActorMovieSitemapPath } from "./src/lib/seo/legacy-sitemap-shards"

const { auth } = NextAuth(authConfig)

/** Indexable detail routes whose path segments are lowercase slugs/ids. */
const CASE_SENSITIVE_SLUG_ROUTES = /^\/(actors|movies|rate)\/./

function applyPublicHtmlCacheHeaders(
  req: NextRequest & { auth?: { user?: unknown } | null },
  res: NextResponse,
  pathname: string,
): NextResponse {
  if (!isPublicHtmlCachePath(pathname)) return res
  const signedIn = Boolean(req.auth?.user) || hasSessionCookie(req.cookies)
  if (signedIn) {
    res.headers.set("Cache-Control", SIGNED_IN_HTML_CACHE_CONTROL)
  } else {
    res.headers.set("Cache-Control", ANON_PUBLIC_HTML_CACHE_CONTROL)
  }
  res.headers.append("Vary", "Cookie")
  return res
}

/**
 * Single middleware entrypoint (project root). Next.js uses this file, not `src/middleware.ts`.
 * - Legacy auth path redirects
 * - www → apex 308 (canonical host; permanent + method-preserving)
 * - Uppercase slug paths under /actors, /movies, /rate → lowercase 308
 * - Accept: text/markdown negotiation for agent corpus pages (rewrite → /api/agent-markdown)
 * - Vary: Accept on negotiated HTML responses so caches do not mix Markdown/HTML
 * - Short s-maxage for anonymous lists/stories/hubs/rate HTML; signed-in stays no-store
 * - NextAuth `authorized` for protected routes (see `src/auth.config.ts`)
 * - HTTP 410 for legacy /sitemaps/actors-N.xml and movies-N.xml (even if public/ still has files)
 */
export default auth((req: NextRequest & { auth: unknown }) => {
  const path = req.nextUrl.pathname

  // Legacy bulk shards: must run before static public/ files are served (middleware
  // precedes public/). App Router catch-all also 410s as defense in depth.
  if (isLegacyActorMovieSitemapPath(path)) {
    return new NextResponse("Gone", {
      status: 410,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=86400",
      },
    })
  }
  // Other sitemap XML: skip auth/markdown/html-cache work.
  if (path.startsWith("/sitemaps/")) {
    return NextResponse.next()
  }

  if (path === "/auth/login" || path.startsWith("/auth/login/")) {
    // Public origin — req.url can be the internal bind address behind Traefik.
    return NextResponse.redirect(publicSiteUrl("/auth/signin"))
  }
  if (path === "/auth/signup" || path.startsWith("/auth/signup/")) {
    return NextResponse.redirect(publicSiteUrl("/auth/register"))
  }

  // Slugs/ids are lowercase (slugs from createSlug, ids are cuids). An uppercase
  // variant (e.g. /actors/Tom-Hanks, from typos or scraped links) otherwise
  // renders a duplicate page. Redirect to the one canonical lowercase URL.
  const lowerPath = CASE_SENSITIVE_SLUG_ROUTES.test(path) ? path.toLowerCase() : path

  const host = req.headers.get("host")
  if (host === "www.actorrating.com") {
    // 308: permanent + preserve method (unlike 301, which may rewrite POST→GET)
    return NextResponse.redirect(
      `https://actorrating.com${lowerPath}${req.nextUrl.search}`,
      308,
    )
  }
  if (lowerPath !== path) {
    const url = publicSiteUrl(lowerPath)
    url.search = req.nextUrl.search
    return NextResponse.redirect(url, 308)
  }

  const normalized = normalizePathname(lowerPath)

  // Agent Markdown: rewrite only for the corpus (/, /lists, hubs, …) when Accept
  // prefers text/markdown — or for unknown paths that would HTML-404.
  // Known HTML surfaces (/news, /discover, /stories, …) always fall through.
  if (shouldRewriteToAgentMarkdown(normalized, req.headers.get("accept"))) {
    const rewriteUrl = req.nextUrl.clone()
    rewriteUrl.pathname = "/api/agent-markdown"
    rewriteUrl.search = ""
    rewriteUrl.searchParams.set("path", normalized)
    return NextResponse.rewrite(rewriteUrl)
  }

  // HTML on negotiated routes must advertise Vary: Accept so CDNs/proxies
  // do not serve HTML to Markdown clients (or the reverse).
  if (isMarkdownNegotiatedPath(normalized)) {
    const res = NextResponse.next()
    res.headers.append("Vary", "Accept")
    return applyPublicHtmlCacheHeaders(
      req as NextRequest & { auth?: { user?: unknown } | null },
      res,
      normalized,
    )
  }

  const res = NextResponse.next()
  return applyPublicHtmlCacheHeaders(
    req as NextRequest & { auth?: { user?: unknown } | null },
    res,
    normalized,
  )
})

export const config = {
  // Include /sitemaps/* so legacy actors-N / movies-N shards can 410 even when
  // stale files remain under public/sitemaps/ (static files otherwise win).
  matcher: ["/((?!_next|api|favicon\\.ico|sitemap\\.xml|robots\\.txt).*)"],
}
