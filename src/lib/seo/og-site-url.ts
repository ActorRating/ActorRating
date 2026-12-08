/**
 * Absolute OG image URLs on actorrating.com (never a bare TMDB asset).
 */

import { getPublicSiteOrigin } from "@/lib/site-url"

export type SiteOgKind = "lists" | "stories" | "list" | "hub" | "rate"

export function siteOgImageUrl(
  kind: SiteOgKind,
  params: Record<string, string | undefined | null> = {},
): string {
  const origin = getPublicSiteOrigin()
  const url = new URL("/api/og/site", `${origin}/`)
  url.searchParams.set("type", kind)
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== "") url.searchParams.set(key, value)
  }
  return url.toString()
}

export function siteOgImageMeta(
  kind: SiteOgKind,
  params: Record<string, string | undefined | null> = {},
  alt: string,
) {
  return {
    url: siteOgImageUrl(kind, params),
    width: 1200,
    height: 630,
    alt,
  }
}
