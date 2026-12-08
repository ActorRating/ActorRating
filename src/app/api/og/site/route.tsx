export const runtime = "nodejs"
export const dynamic = "force-dynamic"

import { ImageResponse } from "next/og"
import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { checkRateLimit } from "@/lib/rateLimit"
import { getClientIp, isLikelyAbusiveBot } from "@/lib/requestProtection"
import { loadListBySlug } from "@/lib/lists/load-lists"
import { isHubEnabled } from "@/lib/movie-best-performances/hub-allowlist"
import {
  computeCommunityStatsFromRatings,
  getCommunityStatsForPair,
} from "@/lib/ratings/community-stats"
import { OgCard, OG_HEIGHT, OG_WIDTH } from "@/lib/seo/og-card"

function truncate(text: string, max: number): string {
  const t = text.trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1).trimEnd()}…`
}

function pngResponse(element: React.ReactElement) {
  return new ImageResponse(element, {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}

export async function GET(req: NextRequest) {
  try {
    if (isLikelyAbusiveBot(req)) {
      return new Response("Forbidden", { status: 403 })
    }
    const clientIp = getClientIp(req)
    const limit = await checkRateLimit(clientIp, "og")
    if (!limit.allowed) {
      return new Response("Too many requests", { status: 429 })
    }

    const { searchParams } = new URL(req.url)
    const type = (searchParams.get("type") || "").toLowerCase()

    if (type === "lists") {
      return pngResponse(
        <OgCard
          eyebrow="Curated"
          title="Lists"
          subtitle="Hand-authored performance listicles with real ActorRating community scores."
        />,
      )
    }

    if (type === "stories") {
      return pngResponse(
        <OgCard
          eyebrow="From the desk"
          title="Stories"
          subtitle="Editorial features on how we score acting — and which performances to rate next."
        />,
      )
    }

    if (type === "list") {
      const slug = searchParams.get("slug")?.trim()
      if (!slug) {
        return new Response("slug required", { status: 400 })
      }
      const list = loadListBySlug(slug)
      if (!list) {
        return pngResponse(
          <OgCard title="List" subtitle="ActorRating curated performances" />,
        )
      }

      const entryCount = list.entries.length
      let totalSignedInRatings = 0
      try {
        const pairs = list.entries
          .map((e) => ({ actorSlug: e.actorSlug, movieSlug: e.movieSlug }))
          .filter((e) => e.actorSlug && e.movieSlug)
        if (pairs.length > 0) {
          const actors = await prisma.actor.findMany({
            where: { slug: { in: [...new Set(pairs.map((p) => p.actorSlug))] } },
            select: { id: true, slug: true },
          })
          const movies = await prisma.movie.findMany({
            where: { slug: { in: [...new Set(pairs.map((p) => p.movieSlug))] } },
            select: { id: true, slug: true },
          })
          const actorIdBySlug = new Map(actors.map((a) => [a.slug, a.id]))
          const movieIdBySlug = new Map(movies.map((m) => [m.slug, m.id]))
          const orFilters = pairs
            .map((p) => {
              const actorId = actorIdBySlug.get(p.actorSlug)
              const movieId = movieIdBySlug.get(p.movieSlug)
              if (!actorId || !movieId) return null
              return { actorId, movieId, userId: { not: null } }
            })
            .filter((x): x is { actorId: string; movieId: string; userId: { not: null } } => x != null)
          if (orFilters.length > 0) {
            totalSignedInRatings = await prisma.rating.count({
              where: { OR: orFilters },
            })
          }
        }
      } catch {
        /* still emit branded card */
      }

      const entryLabel = `${entryCount} ${entryCount === 1 ? "performance" : "performances"}`
      const ratingLabel =
        totalSignedInRatings > 0
          ? ` · ${totalSignedInRatings} signed-in ${totalSignedInRatings === 1 ? "rating" : "ratings"}`
          : ""

      return pngResponse(
        <OgCard
          eyebrow="List"
          title={truncate(list.title, 70)}
          subtitle={truncate(list.description, 120)}
          metaLine={`${entryLabel}${ratingLabel}`}
        />,
      )
    }

    if (type === "hub") {
      const slug = searchParams.get("slug")?.trim()
      if (!slug) {
        return new Response("slug required", { status: 400 })
      }
      if (!(await isHubEnabled(prisma, slug))) {
        return pngResponse(
          <OgCard title="Best Performances" subtitle="ActorRating community rankings" />,
        )
      }

      const movie = await prisma.movie.findFirst({
        where: { OR: [{ slug }, { id: slug }] },
        select: { id: true, title: true, year: true, slug: true, isFeaturette: true },
      })
      if (!movie || movie.isFeaturette) {
        return pngResponse(
          <OgCard title="Best Performances" subtitle="ActorRating community rankings" />,
        )
      }

      const yearPart = movie.year ? ` (${movie.year})` : ""
      let score10: number | null = null
      let ratingCount: number | null = null
      try {
        const ratings = await prisma.rating.findMany({
          where: { movieId: movie.id, userId: { not: null } },
          select: {
            emotionalRangeDepth: true,
            characterBelievability: true,
            technicalSkill: true,
            screenPresence: true,
            chemistryInteraction: true,
            updatedAt: true,
          },
        })
        const stats = computeCommunityStatsFromRatings(ratings)
        if (stats.count > 0) {
          ratingCount = stats.count
          if (stats.avg10 != null) score10 = stats.avg10
        }
      } catch {
        /* branded card still ok */
      }

      return pngResponse(
        <OgCard
          eyebrow="Best performances"
          title={truncate(`${movie.title}${yearPart}`, 64)}
          subtitle="Community rankings for every lead and supporting role"
          score10={score10}
          ratingCount={ratingCount}
        />,
      )
    }

    if (type === "rate") {
      const movieSlug = searchParams.get("movie")?.trim()
      const actorSlug = searchParams.get("actor")?.trim()
      if (!movieSlug || !actorSlug) {
        return new Response("movie and actor required", { status: 400 })
      }

      const [movie, actor] = await Promise.all([
        prisma.movie.findFirst({
          where: { OR: [{ slug: movieSlug }, { id: movieSlug }] },
          select: { id: true, title: true, year: true },
        }),
        prisma.actor.findFirst({
          where: { OR: [{ slug: actorSlug }, { id: actorSlug }] },
          select: { id: true, name: true },
        }),
      ])

      if (!movie || !actor) {
        return pngResponse(
          <OgCard title="Rate a performance" subtitle="ActorRating community scores" />,
        )
      }

      const yearPart = movie.year ? ` (${movie.year})` : ""
      let score10: number | null = null
      let ratingCount: number | null = null
      try {
        const stats = await getCommunityStatsForPair(prisma, actor.id, movie.id)
        if (stats.count > 0) {
          ratingCount = stats.count
          if (stats.avg10 != null) score10 = stats.avg10
        }
      } catch {
        /* branded card still ok */
      }

      return pngResponse(
        <OgCard
          eyebrow="Rate"
          title={truncate(actor.name, 42)}
          subtitle={truncate(`in ${movie.title}${yearPart}`, 70)}
          score10={score10}
          ratingCount={ratingCount}
        />,
      )
    }

    return new Response("Unknown type", { status: 400 })
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e)
    return new Response(`OG site error: ${message}`, {
      status: 500,
      headers: { "content-type": "text/plain" },
    })
  }
}
