/**
 * Resolve list entries against DB: names, community avg, indexability warnings.
 */
import "server-only"
import { prisma } from "@/lib/prisma"
import { isRatePageIndexable } from "@/lib/rate-page-seo"
import {
  hubBestPerformancesPath,
  loadEnabledHubSlugSet,
} from "@/lib/movie-best-performances/hub-allowlist"
import type { ListEntryFrontmatter } from "./load-lists"

const SYSTEM_USER_ID = "uuid-from-auth-users"

/** Hub eligibility scans the whole ratings table. Share one result across requests. */
const HUB_CACHE_MS = 60_000
let hubCache: { at: number; value: ReadonlySet<string> } | null = null
let hubInflight: Promise<ReadonlySet<string>> | null = null

export function resetListHubCacheForTests(): void {
  hubCache = null
  hubInflight = null
}

async function getEnabledHubs(): Promise<ReadonlySet<string>> {
  const now = Date.now()
  if (hubCache && now - hubCache.at < HUB_CACHE_MS) return hubCache.value
  if (!hubInflight) {
    hubInflight = loadEnabledHubSlugSet(prisma)
      .then((value) => {
        hubCache = { at: Date.now(), value }
        hubInflight = null
        return value
      })
      .catch((error) => {
        hubInflight = null
        throw error
      })
  }
  return hubInflight
}

export type EnrichedListEntry = {
  actorSlug: string
  movieSlug: string
  actorName: string
  movieTitle: string
  movieYear: number | null
  actorImageUrl: string | null
  moviePosterUrl: string | null
  /** Film-level Critic Aggregate (TMDB), when present */
  movieCriticAggregate: number | null
  actorPath: string
  hubPath: string | null
  ratePath: string
  communityAvg10: number | null
  communityRatingCount: number
  tier: string | null
  indexable: boolean
  exists: boolean
  warning: string | null
}

function computeAvg10(ratings: Array<{
  emotionalRangeDepth: number | null
  characterBelievability: number | null
  technicalSkill: number | null
  screenPresence: number | null
  chemistryInteraction: number | null
}>): number | null {
  if (ratings.length === 0) return null
  const totals = ratings.map((r) => {
    const parts = [
      r.emotionalRangeDepth,
      r.characterBelievability,
      r.technicalSkill,
      r.screenPresence,
      r.chemistryInteraction,
    ].filter((v): v is number => typeof v === "number")
    if (parts.length === 0) return null
    return parts.reduce((s, v) => s + v, 0) / parts.length
  }).filter((v): v is number => v != null)
  if (totals.length === 0) return null
  const avg100 = totals.reduce((s, v) => s + v, 0) / totals.length
  return Number((avg100 / 10).toFixed(1))
}

type ActorRow = {
  id: string
  name: string
  slug: string | null
  imageUrl: string | null
}

type MovieRow = {
  id: string
  title: string
  year: number
  slug: string | null
  indexingCohort: number
  isFeaturette: boolean
  posterUrl: string | null
  tmdbRating: number | null
}

type PerfRow = {
  actorId: string
  movieId: string
  userId: string | null
  seededAggregateScore: number | null
  tier: string | null
  order: number | null
  createdAt: Date
}

type RatingRow = {
  actorId: string
  movieId: string
  emotionalRangeDepth: number | null
  characterBelievability: number | null
  technicalSkill: number | null
  screenPresence: number | null
  chemistryInteraction: number | null
}

function pairKey(actorId: string, movieId: string): string {
  return `${actorId}:${movieId}`
}

function missingEntry(
  entry: ListEntryFrontmatter,
  listSlug: string,
): EnrichedListEntry {
  const warning = `[lists:${listSlug}] Missing actor/movie for ${entry.movieSlug}/${entry.actorSlug}`
  console.warn(warning)
  return {
    actorSlug: entry.actorSlug,
    movieSlug: entry.movieSlug,
    actorName: entry.actorSlug,
    movieTitle: entry.movieSlug,
    movieYear: null,
    actorImageUrl: null,
    moviePosterUrl: null,
    movieCriticAggregate: null,
    actorPath: `/actors/${entry.actorSlug}`,
    hubPath: null,
    ratePath: `/rate/${entry.movieSlug}/${entry.actorSlug}`,
    communityAvg10: null,
    communityRatingCount: 0,
    tier: null,
    indexable: false,
    exists: false,
    warning,
  }
}

function pickPerformance(rows: PerfRow[]): PerfRow | undefined {
  const system = rows.find((row) => row.userId === SYSTEM_USER_ID)
  if (system) return system
  return [...rows].sort((a, b) => {
    const ao = a.order ?? Number.MAX_SAFE_INTEGER
    const bo = b.order ?? Number.MAX_SAFE_INTEGER
    if (ao !== bo) return ao - bo
    return a.createdAt.getTime() - b.createdAt.getTime()
  })[0]
}

export async function enrichListEntries(
  entries: ListEntryFrontmatter[],
  listSlug: string,
): Promise<EnrichedListEntry[]> {
  if (entries.length === 0) return []

  const enabledHubs = await getEnabledHubs()
  const actorSlugs = [...new Set(entries.map((entry) => entry.actorSlug))]
  const movieSlugs = [...new Set(entries.map((entry) => entry.movieSlug))]

  const [actors, movies] = await Promise.all([
    prisma.actor.findMany({
      where: { slug: { in: actorSlugs } },
      select: { id: true, name: true, slug: true, imageUrl: true },
    }),
    prisma.movie.findMany({
      where: { slug: { in: movieSlugs } },
      select: {
        id: true,
        title: true,
        year: true,
        slug: true,
        indexingCohort: true,
        isFeaturette: true,
        posterUrl: true,
        tmdbRating: true,
      },
    }),
  ])

  const actorBySlug = new Map<string, ActorRow>()
  for (const actor of actors) {
    if (actor.slug) actorBySlug.set(actor.slug, actor)
  }
  const movieBySlug = new Map<string, MovieRow>()
  for (const movie of movies) {
    if (movie.slug) movieBySlug.set(movie.slug, movie)
  }

  const pairs: Array<{ actorId: string; movieId: string }> = []
  const seenPairs = new Set<string>()
  for (const entry of entries) {
    const actor = actorBySlug.get(entry.actorSlug)
    const movie = movieBySlug.get(entry.movieSlug)
    if (!actor || !movie || movie.isFeaturette) continue
    const key = pairKey(actor.id, movie.id)
    if (seenPairs.has(key)) continue
    seenPairs.add(key)
    pairs.push({ actorId: actor.id, movieId: movie.id })
  }

  const perfByPair = new Map<string, PerfRow[]>()
  const ratingsByPair = new Map<string, RatingRow[]>()
  if (pairs.length > 0) {
    const [perfs, ratings] = await Promise.all([
      prisma.performance.findMany({
        where: { OR: pairs },
        select: {
          actorId: true,
          movieId: true,
          userId: true,
          seededAggregateScore: true,
          tier: true,
          order: true,
          createdAt: true,
        },
      }),
      prisma.rating.findMany({
        where: { userId: { not: null }, OR: pairs },
        select: {
          actorId: true,
          movieId: true,
          emotionalRangeDepth: true,
          characterBelievability: true,
          technicalSkill: true,
          screenPresence: true,
          chemistryInteraction: true,
        },
      }),
    ])
    for (const perf of perfs) {
      const key = pairKey(perf.actorId, perf.movieId)
      const list = perfByPair.get(key)
      if (list) list.push(perf)
      else perfByPair.set(key, [perf])
    }
    for (const rating of ratings) {
      const key = pairKey(rating.actorId, rating.movieId)
      const list = ratingsByPair.get(key)
      if (list) list.push(rating)
      else ratingsByPair.set(key, [rating])
    }
  }

  return entries.map((entry) => {
    const actor = actorBySlug.get(entry.actorSlug)
    const movie = movieBySlug.get(entry.movieSlug)
    if (!actor || !movie || movie.isFeaturette) return missingEntry(entry, listSlug)

    const key = pairKey(actor.id, movie.id)
    const perf = pickPerformance(perfByPair.get(key) ?? [])
    const ratings = ratingsByPair.get(key) ?? []
    const communityRatingCount = ratings.length
    const communityAvg10 = computeAvg10(ratings)
    const seededAggregateScore =
      typeof perf?.seededAggregateScore === "number" ? perf.seededAggregateScore : null
    const tier = perf?.tier ?? null

    const indexable = isRatePageIndexable({
      movieSlug: movie.slug ?? movie.id,
      movieTitle: movie.title,
      actorSlug: actor.slug ?? entry.actorSlug,
      indexingCohort: movie.indexingCohort,
      seededAggregateScore,
      communityRatingCount,
      tier,
    })

    let warning: string | null = null
    if (!perf) {
      warning = `[lists:${listSlug}] No Performance row for ${movie.slug}/${actor.slug}`
    } else if (tier === "MINOR") {
      warning = `[lists:${listSlug}] Entry is tier=MINOR (noindex): ${movie.slug}/${actor.slug}`
    } else if (!indexable) {
      warning = `[lists:${listSlug}] Entry is not indexable: ${movie.slug}/${actor.slug} (tier=${tier}, community=${communityRatingCount}, seeded=${seededAggregateScore ?? "null"}, cohort=${movie.indexingCohort})`
    }
    if (warning) console.warn(warning)

    const actorSlug = actor.slug ?? entry.actorSlug
    const movieSlug = movie.slug ?? entry.movieSlug

    return {
      actorSlug,
      movieSlug,
      actorName: actor.name,
      movieTitle: movie.title,
      movieYear: movie.year,
      actorImageUrl: actor.imageUrl ?? null,
      moviePosterUrl: movie.posterUrl ?? null,
      movieCriticAggregate:
        typeof movie.tmdbRating === "number" ? movie.tmdbRating : null,
      actorPath: `/actors/${actorSlug}`,
      hubPath: hubBestPerformancesPath(movieSlug, enabledHubs),
      ratePath: `/rate/${movie.slug ?? movie.id}/${actor.slug ?? actor.id}`,
      communityAvg10,
      communityRatingCount,
      tier,
      indexable,
      exists: true,
      warning,
    }
  })
}
