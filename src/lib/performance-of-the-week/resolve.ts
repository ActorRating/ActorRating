/**
 * Resolve this week's featured performance:
 * 1) Admin pin for Istanbul weekStartKey
 * 2) Deterministic auto pick from most-rated recent pairs (cached for the week)
 * 3) Hardcoded weekly hero rotation fallback (no DB)
 *
 * Server-only — import from this file, not from the client-safe barrel index.
 */

import "server-only"

import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { isStaticProductionBuild } from "@/lib/is-static-build"
import { cacheDelete, cacheGet, cacheSet, makeCacheKey } from "@/lib/cache"
import { LEADERBOARD_TIMEZONE } from "@/lib/leaderboard/constants"
import { getIstanbulWeekBounds } from "@/lib/leaderboard/week"
import { getCommunityStatsForPair } from "@/lib/ratings/community-stats"
import { getRateUrl } from "@/lib/slugHelper"
import {
  getCurrentWeeklyHeroConfig,
  weeklyHeroLookupTarget,
} from "@/lib/weekly-hero-performance"
import { createActorSlug, createMovieSlug } from "@/lib/createSlug"
import {
  AUTO_PICK_CANDIDATE_POOL,
  AUTO_PICK_MIN_RATINGS,
  AUTO_PICK_RECENT_DAYS,
  POTW_CACHE_MAX_TTL_SECONDS,
} from "@/lib/performance-of-the-week/constants"
import {
  cacheTtlSecondsUntil,
  stableIndexFromWeekKey,
} from "@/lib/performance-of-the-week/pick"
import type {
  PerformanceOfTheWeekPayload,
  PerformanceOfTheWeekSource,
} from "@/lib/performance-of-the-week/types"

type CandidateRow = {
  performanceId: string
  actorId: string
  movieId: string
  actorName: string
  actorSlug: string | null
  actorImageUrl: string | null
  movieTitle: string
  movieYear: number
  movieSlug: string | null
  moviePosterUrl: string | null
  character: string | null
  ratingCount: number
  avgScore100: number | null
}

function cacheKeyForWeek(weekStartKey: string): string {
  return makeCacheKey("potw:resolve:v1", [weekStartKey])
}

function toAvg10(avgScore100: number | null | undefined): number | null {
  if (avgScore100 == null || !Number.isFinite(avgScore100) || avgScore100 <= 0) {
    return null
  }
  return Number((avgScore100 / 10).toFixed(1))
}

async function loadPayloadFromPerformanceId(
  performanceId: string,
  week: { weekStartKey: string; start: Date; end: Date },
  source: PerformanceOfTheWeekSource,
): Promise<PerformanceOfTheWeekPayload | null> {
  const perf = await prisma.performance.findUnique({
    where: { id: performanceId },
    select: {
      id: true,
      actorId: true,
      movieId: true,
      character: true,
      actor: {
        select: { id: true, name: true, slug: true, imageUrl: true },
      },
      movie: {
        select: {
          id: true,
          title: true,
          year: true,
          slug: true,
          posterUrl: true,
          isFeaturette: true,
        },
      },
    },
  })
  if (!perf || perf.movie.isFeaturette) return null

  const stats = await getCommunityStatsForPair(prisma, perf.actorId, perf.movieId)

  return {
    weekStartKey: week.weekStartKey,
    weekStartIso: week.start.toISOString(),
    weekEndIso: week.end.toISOString(),
    timezone: LEADERBOARD_TIMEZONE,
    source,
    performanceId: perf.id,
    actorId: perf.actorId,
    movieId: perf.movieId,
    actorName: perf.actor.name,
    actorSlug: perf.actor.slug,
    actorImageUrl: perf.actor.imageUrl,
    movieTitle: perf.movie.title,
    movieYear: perf.movie.year,
    movieSlug: perf.movie.slug,
    moviePosterUrl: perf.movie.posterUrl,
    character: perf.character,
    avgScore10: stats.avg10,
    ratingCount: stats.count,
    rateHref: getRateUrl(
      { id: perf.actorId, name: perf.actor.name, slug: perf.actor.slug },
      {
        id: perf.movieId,
        title: perf.movie.title,
        year: perf.movie.year,
        slug: perf.movie.slug,
      },
    ),
  }
}

function fallbackFromHardcodedRotation(
  week: { weekStartKey: string; start: Date; end: Date },
  now: Date,
): PerformanceOfTheWeekPayload {
  const cfg = getCurrentWeeklyHeroConfig(now)
  const lookup = weeklyHeroLookupTarget(now)
  const actorSlug = createActorSlug(cfg.actor)
  const movieSlug = createMovieSlug(cfg.movie, lookup.year)
  return {
    weekStartKey: week.weekStartKey,
    weekStartIso: week.start.toISOString(),
    weekEndIso: week.end.toISOString(),
    timezone: LEADERBOARD_TIMEZONE,
    source: "fallback",
    performanceId: null,
    actorId: actorSlug,
    movieId: movieSlug,
    actorName: cfg.actor,
    actorSlug,
    actorImageUrl: null,
    movieTitle: cfg.movie,
    movieYear: lookup.year,
    movieSlug,
    moviePosterUrl: null,
    character: cfg.character ?? null,
    avgScore10: null,
    ratingCount: 0,
    rateHref: getRateUrl(
      { id: actorSlug, name: cfg.actor, slug: actorSlug },
      { id: movieSlug, title: cfg.movie, year: lookup.year, slug: movieSlug },
    ),
  }
}

async function tryEnrichFallbackFromLookup(
  fallback: PerformanceOfTheWeekPayload,
): Promise<PerformanceOfTheWeekPayload> {
  try {
    const [actor, movie] = await Promise.all([
      prisma.actor.findFirst({
        where: { name: fallback.actorName },
        select: { id: true, name: true, slug: true, imageUrl: true },
      }),
      prisma.movie.findFirst({
        where: { title: fallback.movieTitle, year: fallback.movieYear },
        select: {
          id: true,
          title: true,
          year: true,
          slug: true,
          posterUrl: true,
          isFeaturette: true,
        },
      }),
    ])
    if (!actor || !movie || movie.isFeaturette) return fallback

    const perf = await prisma.performance.findFirst({
      where: { actorId: actor.id, movieId: movie.id },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      select: { id: true, character: true },
    })

    const stats = await getCommunityStatsForPair(prisma, actor.id, movie.id)

    return {
      ...fallback,
      performanceId: perf?.id ?? null,
      actorId: actor.id,
      movieId: movie.id,
      actorName: actor.name,
      actorSlug: actor.slug,
      actorImageUrl: actor.imageUrl,
      movieTitle: movie.title,
      movieYear: movie.year,
      movieSlug: movie.slug,
      moviePosterUrl: movie.posterUrl,
      character: perf?.character ?? fallback.character,
      avgScore10: stats.avg10,
      ratingCount: stats.count,
      rateHref: getRateUrl(
        { id: actor.id, name: actor.name, slug: actor.slug },
        {
          id: movie.id,
          title: movie.title,
          year: movie.year,
          slug: movie.slug,
        },
      ),
    }
  } catch {
    return fallback
  }
}

async function queryAutoCandidates(recentOnly: boolean): Promise<CandidateRow[]> {
  return prisma.$queryRaw<CandidateRow[]>`
    WITH scored AS (
      SELECT
        r."actorId",
        r."movieId",
        COUNT(*)::int AS "ratingCount",
        AVG(r."weightedScore") AS "avgScore100"
      FROM "Rating" r
      JOIN "Movie" m ON m.id = r."movieId"
      WHERE r."userId" IS NOT NULL
        AND NOT m."isFeaturette"
        ${recentOnly
          ? Prisma.sql`AND r."createdAt" >= (NOW() - make_interval(days => ${AUTO_PICK_RECENT_DAYS}::int))`
          : Prisma.empty}
      GROUP BY r."actorId", r."movieId"
      HAVING COUNT(*) >= ${AUTO_PICK_MIN_RATINGS}
    )
    SELECT
      p.id AS "performanceId",
      s."actorId",
      s."movieId",
      a.name AS "actorName",
      a.slug AS "actorSlug",
      a."imageUrl" AS "actorImageUrl",
      m.title AS "movieTitle",
      m.year AS "movieYear",
      m.slug AS "movieSlug",
      m."posterUrl" AS "moviePosterUrl",
      p.character,
      s."ratingCount",
      s."avgScore100"::float AS "avgScore100"
    FROM scored s
    JOIN "Actor" a ON a.id = s."actorId"
    JOIN "Movie" m ON m.id = s."movieId"
    JOIN LATERAL (
      SELECT p2.id, p2.character
      FROM "Performance" p2
      WHERE p2."actorId" = s."actorId" AND p2."movieId" = s."movieId"
      ORDER BY
        CASE
          WHEN p2.tier IN ('LEAD', 'SUPPORTING') THEN 0
          WHEN p2.tier IS NOT NULL AND p2.tier::text <> 'MINOR' THEN 1
          WHEN p2.tier = 'MINOR' THEN 2
          ELSE 3
        END,
        CASE WHEN p2."userId" = 'uuid-from-auth-users' THEN 0 ELSE 1 END,
        p2."order" ASC NULLS LAST,
        p2."createdAt" ASC
      LIMIT 1
    ) p ON TRUE
    ORDER BY s."ratingCount" DESC, s."avgScore100" DESC NULLS LAST, p.id ASC
    LIMIT ${AUTO_PICK_CANDIDATE_POOL}
  `
}

function candidateToPayload(
  row: CandidateRow,
  week: { weekStartKey: string; start: Date; end: Date },
  source: PerformanceOfTheWeekSource,
): PerformanceOfTheWeekPayload {
  return {
    weekStartKey: week.weekStartKey,
    weekStartIso: week.start.toISOString(),
    weekEndIso: week.end.toISOString(),
    timezone: LEADERBOARD_TIMEZONE,
    source,
    performanceId: row.performanceId,
    actorId: row.actorId,
    movieId: row.movieId,
    actorName: row.actorName,
    actorSlug: row.actorSlug,
    actorImageUrl: row.actorImageUrl,
    movieTitle: row.movieTitle,
    movieYear: row.movieYear,
    movieSlug: row.movieSlug,
    moviePosterUrl: row.moviePosterUrl,
    character: row.character,
    avgScore10: toAvg10(row.avgScore100),
    ratingCount: row.ratingCount,
    rateHref: getRateUrl(
      { id: row.actorId, name: row.actorName, slug: row.actorSlug },
      {
        id: row.movieId,
        title: row.movieTitle,
        year: row.movieYear,
        slug: row.movieSlug,
      },
    ),
  }
}

async function autoPick(
  week: { weekStartKey: string; start: Date; end: Date },
): Promise<PerformanceOfTheWeekPayload | null> {
  let candidates = await queryAutoCandidates(true)
  if (candidates.length === 0) {
    candidates = await queryAutoCandidates(false)
  }
  if (candidates.length === 0) return null

  const idx = stableIndexFromWeekKey(week.weekStartKey, candidates.length)
  return candidateToPayload(candidates[idx], week, "auto")
}

/**
 * Resolve the featured performance for the Istanbul week containing `now`.
 * Cached per weekStartKey until week end (or soft max TTL).
 */
export async function resolvePerformanceOfTheWeek(
  now: Date = new Date(),
): Promise<PerformanceOfTheWeekPayload> {
  const week = getIstanbulWeekBounds(now)
  const ttl = cacheTtlSecondsUntil(week.end, now, POTW_CACHE_MAX_TTL_SECONDS)

  if (isStaticProductionBuild()) {
    return fallbackFromHardcodedRotation(week, now)
  }

  const cached = await cacheGet<PerformanceOfTheWeekPayload>(cacheKeyForWeek(week.weekStartKey))
  if (cached && cached.weekStartKey === week.weekStartKey) {
    return cached
  }

  try {
    const pin = await prisma.performanceOfTheWeekPin.findUnique({
      where: { weekStartKey: week.weekStartKey },
      select: { performanceId: true },
    })

    if (pin?.performanceId) {
      const pinned = await loadPayloadFromPerformanceId(pin.performanceId, week, "pinned")
      if (pinned) {
        await cacheSet(cacheKeyForWeek(week.weekStartKey), pinned, ttl)
        return pinned
      }
    }

    const auto = await autoPick(week)
    if (auto) {
      await cacheSet(cacheKeyForWeek(week.weekStartKey), auto, ttl)
      return auto
    }
  } catch {
    /* DB / cache unavailable — fall through */
  }

  const fallback = await tryEnrichFallbackFromLookup(
    fallbackFromHardcodedRotation(week, now),
  )
  try {
    await cacheSet(cacheKeyForWeek(week.weekStartKey), fallback, Math.min(ttl, 300))
  } catch {
    /* ignore */
  }
  return fallback
}

/** Drop cached resolution after an admin pin change. */
export async function invalidatePerformanceOfTheWeekCache(
  weekStartKey: string,
): Promise<void> {
  await cacheDelete(cacheKeyForWeek(weekStartKey))
}
