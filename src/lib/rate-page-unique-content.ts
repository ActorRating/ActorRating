/**
 * SSR unique-content blocks for /rate pages (role, film, awards, other roles, hub).
 * Only returns sections backed by real DB / curated award data — never fabricated.
 */

import type { PrismaClient } from "@prisma/client"
import { createSlug } from "@/lib/createSlug"
import {
  hubBestPerformancesPath,
  loadEnabledHubSlugSet,
} from "@/lib/movie-best-performances/hub-allowlist"

/** Must match SYSTEM_USER_ID in movie-ingestion (avoid heavy import). */
const SYSTEM_USER_ID = "uuid-from-auth-users"
import { lookupPerformanceAwards } from "@/lib/performance-awards/lookup"
import type { PerformanceAwardRecord } from "@/lib/performance-awards/types"
import {
  hasIndexableRoleCharacter,
  isRatePageIndexable,
  pickIndexableCharacter,
} from "@/lib/rate-page-seo"

export type RatePageUniqueContentLink = {
  href: string
  label: string
  subtitle?: string
}

export type RatePageUniqueContent = {
  character: string | null
  film: {
    title: string
    year: number
    href: string
    director: string | null
  }
  awards: PerformanceAwardRecord[]
  otherRatedRoles: RatePageUniqueContentLink[]
  bestPerformancesHub: RatePageUniqueContentLink | null
}

/**
 * Load unique-content blocks for a resolved rate page.
 * Safe to call from the rate Server Component (Prisma only).
 */
export async function loadRatePageUniqueContent(
  prisma: PrismaClient,
  input: {
    actorId: string
    movieId: string
    actorName: string
    actorSlug: string | null
    movieTitle: string
    movieSlug: string | null
    movieYear: number
    director: string | null
    character: string | null
  },
): Promise<RatePageUniqueContent> {
  const character = hasIndexableRoleCharacter(input.character)
    ? pickIndexableCharacter([input.character])
    : null

  const movieSeg = input.movieSlug ?? input.movieId
  const film = {
    title: input.movieTitle,
    year: input.movieYear,
    href: `/movies/${movieSeg}`,
    director:
      input.director?.trim() && input.director.trim().toLowerCase() !== "unknown"
        ? input.director.trim()
        : null,
  }

  const awards = lookupPerformanceAwards(input.actorName, input.movieTitle)

  const [enabledHubs, otherPerf] = await Promise.all([
    loadEnabledHubSlugSet(prisma).catch(() => new Set<string>()),
    prisma.performance.findMany({
      where: {
        actorId: input.actorId,
        movieId: { not: input.movieId },
        tier: { in: ["LEAD", "SUPPORTING"] },
        userId: SYSTEM_USER_ID,
      },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      take: 24,
      select: {
        character: true,
        tier: true,
        seededAggregateScore: true,
        movie: {
          select: {
            id: true,
            title: true,
            slug: true,
            year: true,
            indexingCohort: true,
            isFeaturette: true,
          },
        },
      },
    }),
  ])

  const hubPath =
    input.movieSlug != null
      ? hubBestPerformancesPath(input.movieSlug, enabledHubs)
      : null
  const bestPerformancesHub: RatePageUniqueContentLink | null = hubPath
    ? {
        href: hubPath,
        label: `Performances in ${input.movieTitle}`,
        subtitle: "Community ranking hub",
      }
    : null

  // Other roles that have at least one signed-in rating (truly "rated").
  const movieIds = [...new Set(otherPerf.map((p) => p.movie.id))]
  const ratingCounts =
    movieIds.length === 0
      ? []
      : await prisma.rating.groupBy({
          by: ["movieId"],
          where: {
            actorId: input.actorId,
            movieId: { in: movieIds },
            userId: { not: null },
          },
          _count: { _all: true },
        })
  const countByMovie = new Map(ratingCounts.map((r) => [r.movieId, r._count._all]))

  const otherRatedRoles: RatePageUniqueContentLink[] = []
  const seenMovies = new Set<string>()
  for (const row of otherPerf) {
    if (row.movie.isFeaturette) continue
    if (seenMovies.has(row.movie.id)) continue
    const count = countByMovie.get(row.movie.id) ?? 0
    if (count < 1) continue
    if (
      !isRatePageIndexable({
        movieSlug: row.movie.slug,
        movieTitle: row.movie.title,
        indexingCohort: row.movie.indexingCohort,
        seededAggregateScore: row.seededAggregateScore,
        communityRatingCount: count,
        tier: row.tier,
        character: row.character,
      })
    ) {
      continue
    }
    seenMovies.add(row.movie.id)
    const role = pickIndexableCharacter([row.character])
    otherRatedRoles.push({
      href: `/rate/${row.movie.slug ?? row.movie.id}/${input.actorSlug ?? input.actorId}`,
      label: role
        ? `${input.actorName} as ${role}`
        : `${input.actorName} in ${row.movie.title}`,
      subtitle: `${row.movie.title} (${row.movie.year}) · ${count} signed-in ${
        count === 1 ? "rating" : "ratings"
      }`,
    })
    if (otherRatedRoles.length >= 8) break
  }

  return {
    character,
    film,
    awards,
    otherRatedRoles,
    bestPerformancesHub,
  }
}

/** Director slug helper for optional film context links (pure). */
export function directorHref(director: string | null | undefined): string | null {
  const d = director?.trim()
  if (!d || d.toLowerCase() === "unknown") return null
  return `/directors/${createSlug(d)}`
}
