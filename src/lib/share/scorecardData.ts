import "server-only"

import { prisma } from "@/lib/prisma"
import {
  COMMUNITY_STAT_FIELDS,
  getCommunityStatsForPair,
  type CommunityStatField,
} from "@/lib/ratings/community-stats"
import { toEmbeddedImageDataUrl } from "@/lib/share/allowedImage"
import { buildDebateHook, canShowCommunityScore } from "@/lib/share/debateHook"
import {
  criteriaFromHundreds,
  criteriaFromTens,
  type ScorecardModel,
} from "@/lib/share/scorecardSvg"

export type ScorecardQuery = {
  movie?: string | null
  actor?: string | null
  ratingId?: string | null
  actorName?: string | null
  movieTitle?: string | null
  movieYear?: number | null
  roleName?: string | null
  actorImageUrl?: string | null
  score?: number | null
  criteria?: Partial<Record<CommunityStatField, number | null>>
}

function toTenFromMaybeHundred(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null
  if (value > 10) return Number((value / 10).toFixed(1))
  return Number(value.toFixed(1))
}

function overallFromHundreds(values: number[]): number | null {
  if (values.length === 0) return null
  const avg = values.reduce((s, v) => s + v, 0) / values.length
  return Number((avg / 10).toFixed(1))
}

async function findMovie(segment: string) {
  return (
    (await prisma.movie.findFirst({
      where: { slug: segment },
      select: { id: true, title: true, year: true, slug: true },
    })) ??
    (await prisma.movie.findFirst({
      where: { id: segment },
      select: { id: true, title: true, year: true, slug: true },
    }))
  )
}

async function findActor(segment: string) {
  return (
    (await prisma.actor.findFirst({
      where: { slug: segment },
      select: { id: true, name: true, slug: true, imageUrl: true },
    })) ??
    (await prisma.actor.findFirst({
      where: { id: segment },
      select: { id: true, name: true, slug: true, imageUrl: true },
    }))
  )
}

async function roleForPair(actorId: string, movieId: string): Promise<string | null> {
  const performance = await prisma.performance.findFirst({
    where: { actorId, movieId },
    select: { character: true },
    orderBy: { createdAt: "asc" },
  })
  const role = performance?.character?.trim()
  if (!role || role.toLowerCase() === "unknown") return null
  return role
}

function communityCriteria(
  stats: Awaited<ReturnType<typeof getCommunityStatsForPair>>,
): ScorecardModel["criteria"] {
  if (!canShowCommunityScore(stats.avg10, stats.count) || !("dimensions" in stats)) {
    return criteriaFromTens({})
  }
  return criteriaFromTens(stats.dimensions)
}

export async function loadScorecardModel(query: ScorecardQuery): Promise<ScorecardModel | null> {
  if (query.ratingId) {
    const rating = await prisma.rating.findFirst({
      where: { OR: [{ id: query.ratingId }, { slug: query.ratingId }] },
      include: { actor: true, movie: true },
    })
    if (rating) {
      const stats = await getCommunityStatsForPair(prisma, rating.actorId, rating.movieId)
      const showCommunity = canShowCommunityScore(stats.avg10, stats.count)
      const personal10 =
        rating.shareScore != null
          ? Number((rating.shareScore / 10).toFixed(1))
          : overallFromHundreds([
              rating.emotionalRangeDepth,
              rating.characterBelievability,
              rating.technicalSkill,
              rating.screenPresence,
              rating.chemistryInteraction,
            ])
      const portrait = await toEmbeddedImageDataUrl(rating.actor.imageUrl)
      return {
        actorName: rating.actor.name,
        roleName: rating.roleName || (await roleForPair(rating.actorId, rating.movieId)),
        movieTitle: rating.movie.title,
        movieYear: rating.movie.year,
        portraitDataUrl: portrait,
        mode: "personal",
        overall10: personal10,
        criteria: criteriaFromHundreds({
          emotionalRangeDepth: rating.emotionalRangeDepth,
          characterBelievability: rating.characterBelievability,
          technicalSkill: rating.technicalSkill,
          screenPresence: rating.screenPresence,
          chemistryInteraction: rating.chemistryInteraction,
        }),
        communityOverall10: showCommunity ? stats.avg10 : null,
        communityCount: stats.count,
        debate: buildDebateHook(personal10, showCommunity ? stats.avg10 : null, stats.count),
      }
    }
  }

  const movieSeg = query.movie?.trim()
  const actorSeg = query.actor?.trim()
  if (movieSeg && actorSeg) {
    const [movie, actor] = await Promise.all([findMovie(movieSeg), findActor(actorSeg)])
    if (!movie || !actor) return null
    const stats = await getCommunityStatsForPair(prisma, actor.id, movie.id)
    const showCommunity = canShowCommunityScore(stats.avg10, stats.count)
    const personal10 = toTenFromMaybeHundred(query.score ?? null)
    const hasPersonal = personal10 != null
    const portrait = await toEmbeddedImageDataUrl(query.actorImageUrl || actor.imageUrl)
    const roleName = query.roleName?.trim() || (await roleForPair(actor.id, movie.id))
    if (hasPersonal) {
      const criteriaHundreds: Partial<Record<CommunityStatField, number | null>> = {}
      for (const field of COMMUNITY_STAT_FIELDS) {
        const raw = query.criteria?.[field]
        criteriaHundreds[field] =
          typeof raw === "number" && Number.isFinite(raw)
            ? raw > 10
              ? raw
              : raw * 10
            : personal10 * 10
      }
      return {
        actorName: actor.name,
        roleName,
        movieTitle: movie.title,
        movieYear: movie.year,
        portraitDataUrl: portrait,
        mode: "personal",
        overall10: personal10,
        criteria: criteriaFromHundreds(criteriaHundreds),
        communityOverall10: showCommunity ? stats.avg10 : null,
        communityCount: stats.count,
        debate: buildDebateHook(personal10, showCommunity ? stats.avg10 : null, stats.count),
      }
    }
    return {
      actorName: actor.name,
      roleName,
      movieTitle: movie.title,
      movieYear: movie.year,
      portraitDataUrl: portrait,
      mode: showCommunity ? "community" : "unrated",
      overall10: showCommunity ? stats.avg10 : null,
      criteria: communityCriteria(stats),
      communityOverall10: showCommunity ? stats.avg10 : null,
      communityCount: stats.count,
      debate: null,
    }
  }

  if (query.actorName && query.movieTitle && query.score != null) {
    const personal10 = toTenFromMaybeHundred(query.score)
    const portrait = await toEmbeddedImageDataUrl(query.actorImageUrl)
    const criteriaHundreds: Partial<Record<CommunityStatField, number | null>> = {}
    for (const field of COMMUNITY_STAT_FIELDS) {
      const raw = query.criteria?.[field]
      criteriaHundreds[field] =
        typeof raw === "number" && Number.isFinite(raw) ? (raw > 10 ? raw : raw * 10) : null
    }
    return {
      actorName: query.actorName,
      roleName: query.roleName ?? null,
      movieTitle: query.movieTitle,
      movieYear: query.movieYear ?? null,
      portraitDataUrl: portrait,
      mode: "personal",
      overall10: personal10,
      criteria: criteriaFromHundreds(criteriaHundreds),
      communityOverall10: null,
      communityCount: 0,
      debate: null,
    }
  }

  return null
}
