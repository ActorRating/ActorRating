/**
 * Shared community score for an actor+movie pair — same rule as the /rate/
 * score bubble (GET /api/ratings/community-stats).
 *
 * Only signed-in ratings (userId not null). Average of the five craft
 * dimensions per rating, then mean across ratings, scaled to 0–10.
 */

import type { PrismaClient } from "@prisma/client"

export const COMMUNITY_STAT_FIELDS = [
  "emotionalRangeDepth",
  "characterBelievability",
  "technicalSkill",
  "screenPresence",
  "chemistryInteraction",
] as const

export type CommunityStatField = (typeof COMMUNITY_STAT_FIELDS)[number]

export type CommunityRatingDims = Record<CommunityStatField, number | null>

/** Empty pair: no `dimensions` key (preserves API response shape). */
export type CommunityStatsEmpty = { avg10: null; count: 0; lastUpdated: null }

export type CommunityStatsWithDims = {
  avg10: number | null
  count: number
  dimensions: Record<CommunityStatField, number | null>
  /** ISO timestamp of the most recently updated signed-in rating; null when none. */
  lastUpdated: string | null
}

export type CommunityStatsResult = CommunityStatsEmpty | CommunityStatsWithDims

/** Live rate-UI criterion labels (score bubble / methodology). */
export const COMMUNITY_CRITERION_LABELS: Record<CommunityStatField, string> = {
  emotionalRangeDepth: "Emotional Range & Depth",
  characterBelievability: "Character Believability",
  technicalSkill: "Technical Skill",
  screenPresence: "Screen Presence",
  chemistryInteraction: "Chemistry & Interaction",
}

/** Prose list of the five labels, in COMMUNITY_STAT_FIELDS order. */
export function formatCommunityCriterionList(separator: ", " | "; " = ", "): string {
  const labels = COMMUNITY_STAT_FIELDS.map((field) => COMMUNITY_CRITERION_LABELS[field])
  if (separator === "; ") return labels.join("; ")
  if (labels.length < 2) return labels.join("")
  return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`
}

/**
 * Minimum signed-in ratings before SSR /rate pages expose a community score.
 * Matches JSON-LD aggregateRating thin-sample gate.
 */
export const MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE = 3

function latestUpdatedIso(
  ratings: Array<{ updatedAt?: Date | string | null }>,
): string | null {
  let latestMs = -1
  let latestIso: string | null = null
  for (const r of ratings) {
    const raw = r.updatedAt
    if (raw == null) continue
    const ms = raw instanceof Date ? raw.getTime() : Date.parse(String(raw))
    if (!Number.isFinite(ms) || ms < latestMs) continue
    latestMs = ms
    latestIso = raw instanceof Date ? raw.toISOString() : new Date(ms).toISOString()
  }
  return latestIso
}

export function computeCommunityStatsFromRatings(
  ratings: Array<Partial<CommunityRatingDims> & { updatedAt?: Date | string | null }>,
): CommunityStatsResult {
  if (ratings.length === 0) {
    return { avg10: null, count: 0, lastUpdated: null }
  }

  const lastUpdated = latestUpdatedIso(ratings)

  const perRating = ratings.map((r) => {
    const vals = COMMUNITY_STAT_FIELDS.map((f) => r[f]).filter(
      (v): v is number => typeof v === "number",
    )
    return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0
  })
  const avg100 = perRating.reduce((s, v) => s + v, 0) / perRating.length
  const avg10 = avg100 > 0 ? Number((avg100 / 10).toFixed(1)) : null

  const dimensions = {} as Record<CommunityStatField, number | null>
  for (const field of COMMUNITY_STAT_FIELDS) {
    const vals = ratings
      .map((r) => r[field])
      .filter((v): v is number => typeof v === "number")
    if (vals.length === 0) {
      dimensions[field] = null
    } else {
      const dimAvg100 = vals.reduce((s, v) => s + v, 0) / vals.length
      dimensions[field] = dimAvg100 > 0 ? Number((dimAvg100 / 10).toFixed(1)) : null
    }
  }

  return { avg10, count: ratings.length, dimensions, lastUpdated }
}

/**
 * Community average (0–10) and signed-in rating count for one actor+movie pair.
 * Identical semantics to GET /api/ratings/community-stats.
 */
export async function getCommunityStatsForPair(
  prisma: PrismaClient,
  actorId: string,
  movieId: string,
): Promise<CommunityStatsResult> {
  const ratings = await prisma.rating.findMany({
    where: { actorId, movieId, userId: { not: null } },
    select: {
      emotionalRangeDepth: true,
      characterBelievability: true,
      technicalSkill: true,
      screenPresence: true,
      chemistryInteraction: true,
      updatedAt: true,
    },
  })
  return computeCommunityStatsFromRatings(ratings)
}
