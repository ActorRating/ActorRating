import { getPublicSiteOrigin } from "@/lib/site-url"
import type { ShareCardSize } from "@/lib/share/cardSize"

export function scorecardImagePath(opts: {
  movie?: string | null
  actor?: string | null
  ratingId?: string | null
  size?: ShareCardSize
  extra?: Record<string, string | number | null | undefined>
}): string {
  const url = new URL("/api/og/scorecard", "https://actorrating.com")
  url.searchParams.set("size", opts.size ?? "og")
  if (opts.ratingId) url.searchParams.set("ratingId", opts.ratingId)
  if (opts.movie) url.searchParams.set("movie", opts.movie)
  if (opts.actor) url.searchParams.set("actor", opts.actor)
  if (opts.extra) {
    for (const [key, value] of Object.entries(opts.extra)) {
      if (value == null || value === "") continue
      url.searchParams.set(key, String(value))
    }
  }
  return `${url.pathname}${url.search}`
}

export function scorecardImageUrl(opts: {
  movie?: string | null
  actor?: string | null
  ratingId?: string | null
  size?: ShareCardSize
  extra?: Record<string, string | number | null | undefined>
}): string {
  return `${getPublicSiteOrigin()}${scorecardImagePath(opts)}`
}

export function scorecardOgImageMeta(
  opts: {
    movie?: string | null
    actor?: string | null
    ratingId?: string | null
  },
  alt: string,
) {
  return {
    url: scorecardImageUrl({ ...opts, size: "og" }),
    width: 1200,
    height: 630,
    alt,
  }
}

export function faceoffCardImagePath(opts: {
  shareId?: string | null
  leftId?: string | null
  rightId?: string | null
  pick?: "left" | "right" | null
  size?: ShareCardSize
}): string {
  const url = new URL("/api/og/faceoff", "https://actorrating.com")
  url.searchParams.set("size", opts.size ?? "og")
  if (opts.shareId) url.searchParams.set("shareId", opts.shareId)
  if (opts.leftId) url.searchParams.set("leftId", opts.leftId)
  if (opts.rightId) url.searchParams.set("rightId", opts.rightId)
  if (opts.pick) url.searchParams.set("pick", opts.pick)
  return `${url.pathname}${url.search}`
}

export function faceoffCardImageUrl(opts: {
  shareId?: string | null
  leftId?: string | null
  rightId?: string | null
  pick?: "left" | "right" | null
  size?: ShareCardSize
}): string {
  return `${getPublicSiteOrigin()}${faceoffCardImagePath(opts)}`
}

export function faceoffOgImageMeta(shareId: string, alt: string) {
  return {
    url: faceoffCardImageUrl({ shareId, size: "og" }),
    width: 1200,
    height: 630,
    alt,
  }
}

export function scorecardDownloadName(actorSlug: string | null | undefined, movieSlug: string | null | undefined) {
  const actor = (actorSlug || "actor").replace(/[^a-z0-9-]+/gi, "-").toLowerCase()
  const movie = (movieSlug || "performance").replace(/[^a-z0-9-]+/gi, "-").toLowerCase()
  return `${actor}-${movie}-scorecard.png`
}
