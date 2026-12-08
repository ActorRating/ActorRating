/**
 * Public site aggregates for GET /api/stats.
 * Signed-in ratings only (Rating.userId IS NOT NULL). No user identities.
 */

import type { PrismaClient } from "@prisma/client"
import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
  MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE,
  type CommunityStatField,
} from "@/lib/ratings/community-stats"

export const PUBLIC_STATS_TOP_LIMIT = 10
export const PUBLIC_STATS_MOST_RATED_LIMIT = 5
export const PUBLIC_STATS_WINDOW_DAYS = 30

export type PublicStatsTopPerformance = {
  actorName: string
  actorSlug: string | null
  movieTitle: string
  movieSlug: string | null
  movieYear: number
  character: string | null
  score: number
  signedInCount: number
}

export type PublicStatsCriteriaAverage = {
  field: CommunityStatField
  label: string
  average10: number | null
}

export type PublicStatsPayload = {
  totalSignedInRatings: number
  distinctSignedInRaters: number
  topPerformances: PublicStatsTopPerformance[]
  mostRatedPerformances: PublicStatsTopPerformance[]
  criteriaAverages: PublicStatsCriteriaAverage[]
  ratingsLast30Days: number
  newRatersLast30Days: number
  generatedAt: string
}

type CriterionAvgRow = {
  emotionalRangeDepth: number | null
  characterBelievability: number | null
  technicalSkill: number | null
  screenPresence: number | null
  chemistryInteraction: number | null
}

type TopPerfRow = {
  actorName: string
  actorSlug: string | null
  movieTitle: string
  movieSlug: string | null
  movieYear: number
  character: string | null
  avgScore: number | null
  signedInCount: number | bigint
}

function toNumber(value: number | bigint | null | undefined): number {
  if (value == null) return 0
  return typeof value === "bigint" ? Number(value) : Number(value)
}

/**
 * Coerce Prisma `$queryRaw` AVG values (Decimal | string | number) to a finite
 * number before scaling. Skipping Number() left criteriaAverages as null in prod
 * while topPerformances worked (those already coerced with Number()).
 */
function coerceFiniteNumber(value: unknown): number | null {
  if (value == null) return null
  const n = typeof value === "number" ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function avg100To10(avg100: unknown): number | null {
  const n = coerceFiniteNumber(avg100)
  if (n == null || n <= 0) return null
  return Number((n / 10).toFixed(1))
}

/**
 * Compute public aggregates. All Rating filters require userId IS NOT NULL.
 */
export async function getPublicStats(
  prisma: PrismaClient,
  now: Date = new Date(),
): Promise<PublicStatsPayload> {
  const windowStart = new Date(now.getTime() - PUBLIC_STATS_WINDOW_DAYS * 24 * 60 * 60 * 1000)

  const [
    totalSignedInRatings,
    distinctRows,
    ratingsLast30Days,
    newRatersRows,
    criteriaRows,
    topRows,
    mostRatedRows,
  ] = await Promise.all([
    prisma.rating.count({ where: { userId: { not: null } } }),
    prisma.$queryRaw<Array<{ count: bigint | number }>>`
      SELECT COUNT(DISTINCT r."userId")::int AS count
      FROM "Rating" r
      WHERE r."userId" IS NOT NULL
    `,
    prisma.rating.count({
      where: { userId: { not: null }, createdAt: { gte: windowStart } },
    }),
    prisma.$queryRaw<Array<{ count: bigint | number }>>`
      SELECT COUNT(*)::int AS count
      FROM (
        SELECT r."userId"
        FROM "Rating" r
        WHERE r."userId" IS NOT NULL
        GROUP BY r."userId"
        HAVING MIN(r."createdAt") >= ${windowStart}
      ) first_ratings
    `,
    prisma.$queryRaw<CriterionAvgRow[]>`
      SELECT
        AVG(r."emotionalRangeDepth") AS "emotionalRangeDepth",
        AVG(r."characterBelievability") AS "characterBelievability",
        AVG(r."technicalSkill") AS "technicalSkill",
        AVG(r."screenPresence") AS "screenPresence",
        AVG(r."chemistryInteraction") AS "chemistryInteraction"
      FROM "Rating" r
      WHERE r."userId" IS NOT NULL
    `,
    prisma.$queryRaw<TopPerfRow[]>`
      WITH signed AS (
        SELECT
          r."actorId",
          r."movieId",
          COUNT(*)::int AS "signedInCount",
          AVG(
            (
              r."emotionalRangeDepth" +
              r."characterBelievability" +
              r."technicalSkill" +
              r."screenPresence" +
              r."chemistryInteraction"
            ) / 5.0
          ) AS "avgScore"
        FROM "Rating" r
        WHERE r."userId" IS NOT NULL
        GROUP BY r."actorId", r."movieId"
        HAVING COUNT(*) >= ${MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE}
      )
      SELECT
        a.name AS "actorName",
        a.slug AS "actorSlug",
        m.title AS "movieTitle",
        m.slug AS "movieSlug",
        m.year AS "movieYear",
        c.character,
        s."avgScore",
        s."signedInCount"
      FROM signed s
      JOIN "Actor" a ON a.id = s."actorId"
      JOIN "Movie" m ON m.id = s."movieId"
      LEFT JOIN LATERAL (
        SELECT p.character
        FROM "Performance" p
        WHERE p."actorId" = s."actorId" AND p."movieId" = s."movieId"
        ORDER BY
          CASE
            WHEN p.tier IN ('LEAD', 'SUPPORTING') THEN 0
            WHEN p.tier IS NOT NULL AND p.tier::text <> 'MINOR' THEN 1
            WHEN p.tier = 'MINOR' THEN 2
            ELSE 3
          END,
          p."order" ASC NULLS LAST,
          p."createdAt" ASC
        LIMIT 1
      ) c ON TRUE
      WHERE NOT m."isFeaturette"
      ORDER BY s."avgScore" DESC NULLS LAST, s."signedInCount" DESC
      LIMIT ${PUBLIC_STATS_TOP_LIMIT}
    `,
    prisma.$queryRaw<TopPerfRow[]>`
      WITH signed AS (
        SELECT
          r."actorId",
          r."movieId",
          COUNT(*)::int AS "signedInCount",
          AVG(
            (
              r."emotionalRangeDepth" +
              r."characterBelievability" +
              r."technicalSkill" +
              r."screenPresence" +
              r."chemistryInteraction"
            ) / 5.0
          ) AS "avgScore"
        FROM "Rating" r
        WHERE r."userId" IS NOT NULL
        GROUP BY r."actorId", r."movieId"
        HAVING COUNT(*) >= 1
      )
      SELECT
        a.name AS "actorName",
        a.slug AS "actorSlug",
        m.title AS "movieTitle",
        m.slug AS "movieSlug",
        m.year AS "movieYear",
        c.character,
        s."avgScore",
        s."signedInCount"
      FROM signed s
      JOIN "Actor" a ON a.id = s."actorId"
      JOIN "Movie" m ON m.id = s."movieId"
      LEFT JOIN LATERAL (
        SELECT p.character
        FROM "Performance" p
        WHERE p."actorId" = s."actorId" AND p."movieId" = s."movieId"
        ORDER BY
          CASE
            WHEN p.tier IN ('LEAD', 'SUPPORTING') THEN 0
            WHEN p.tier IS NOT NULL AND p.tier::text <> 'MINOR' THEN 1
            WHEN p.tier = 'MINOR' THEN 2
            ELSE 3
          END,
          p."order" ASC NULLS LAST,
          p."createdAt" ASC
        LIMIT 1
      ) c ON TRUE
      WHERE NOT m."isFeaturette"
      ORDER BY s."signedInCount" DESC, s."avgScore" DESC NULLS LAST
      LIMIT ${PUBLIC_STATS_MOST_RATED_LIMIT}
    `,
  ])

  const criteria = criteriaRows[0]
  const criteriaAverages: PublicStatsCriteriaAverage[] = COMMUNITY_STAT_FIELDS.map(
    (field) => ({
      field,
      label: COMMUNITY_CRITERION_LABELS[field],
      average10: avg100To10(criteria?.[field]),
    }),
  )

  const mapPerf = (row: TopPerfRow): PublicStatsTopPerformance => ({
    actorName: row.actorName,
    actorSlug: row.actorSlug,
    movieTitle: row.movieTitle,
    movieSlug: row.movieSlug,
    movieYear: row.movieYear,
    character: row.character,
    score: avg100To10(row.avgScore) ?? 0,
    signedInCount: toNumber(row.signedInCount),
  })

  const topPerformances: PublicStatsTopPerformance[] = topRows.map(mapPerf)
  const mostRatedPerformances: PublicStatsTopPerformance[] =
    mostRatedRows.map(mapPerf)

  return {
    totalSignedInRatings,
    distinctSignedInRaters: toNumber(distinctRows[0]?.count),
    topPerformances,
    mostRatedPerformances,
    criteriaAverages,
    ratingsLast30Days,
    newRatersLast30Days: toNumber(newRatersRows[0]?.count),
    generatedAt: now.toISOString(),
  }
}
