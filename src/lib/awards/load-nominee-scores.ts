/**
 * Enrich awards nominees with signed-in community averages (server-only).
 * Never returns guest ratings. Score shown only when signedInCount >= 3.
 * Rate/actor/movie hrefs are only set when the catalog rows exist.
 */
import "server-only"
import type { PrismaClient } from "@prisma/client"
import { MIN_COMMUNITY_RATINGS_FOR_INDEX } from "@/lib/rate-page-seo"
import { SYSTEM_USER_ID } from "@/lib/movie-ingestion"
import type { AwardsNominee } from "@/lib/awards/types"

export type EnrichedAwardsNominee = AwardsNominee & {
  ratePath: string | null
  actorPath: string | null
  moviePath: string | null
  signedInCount: number
  /** Community average /10 when signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX. */
  communityAvg10: number | null
  scoreLabel: string
}

function avg10FromRatings(
  ratings: Array<{
    emotionalRangeDepth: number | null
    characterBelievability: number | null
    technicalSkill: number | null
    screenPresence: number | null
    chemistryInteraction: number | null
  }>,
): number | null {
  if (ratings.length === 0) return null
  const totals = ratings
    .map((r) => {
      const parts = [
        r.emotionalRangeDepth,
        r.characterBelievability,
        r.technicalSkill,
        r.screenPresence,
        r.chemistryInteraction,
      ].filter((v): v is number => typeof v === "number")
      if (parts.length === 0) return null
      return parts.reduce((s, v) => s + v, 0) / parts.length
    })
    .filter((v): v is number => v != null)
  if (totals.length === 0) return null
  const avg100 = totals.reduce((s, v) => s + v, 0) / totals.length
  return Number((avg100 / 10).toFixed(1))
}

export async function enrichAwardsNominees(
  prisma: PrismaClient,
  nominees: AwardsNominee[],
): Promise<EnrichedAwardsNominee[]> {
  const out: EnrichedAwardsNominee[] = []

  for (const nom of nominees) {
    let actorPath: string | null = null
    let moviePath: string | null = null
    let ratePath: string | null = null
    let signedInCount = 0
    let communityAvg10: number | null = null

    const actor = nom.actorSlug
      ? await prisma.actor.findFirst({
          where: { slug: nom.actorSlug },
          select: { id: true },
        })
      : null
    const movie = nom.movieSlug
      ? await prisma.movie.findFirst({
          where: { slug: nom.movieSlug },
          select: { id: true },
        })
      : null

    if (actor && nom.actorSlug) actorPath = `/actors/${nom.actorSlug}`
    if (movie && nom.movieSlug) moviePath = `/movies/${nom.movieSlug}`

    if (actor && movie && nom.actorSlug && nom.movieSlug) {
      ratePath = `/rate/${nom.movieSlug}/${nom.actorSlug}`
      const performance = await prisma.performance.findFirst({
        where: {
          actorId: actor.id,
          movieId: movie.id,
          userId: SYSTEM_USER_ID,
        },
        select: { id: true },
      })
      if (performance) {
        const ratings = await prisma.rating.findMany({
          where: {
            performanceId: performance.id,
            userId: { not: null },
          },
          select: {
            emotionalRangeDepth: true,
            characterBelievability: true,
            technicalSkill: true,
            screenPresence: true,
            chemistryInteraction: true,
          },
        })
        signedInCount = ratings.length
        if (signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX) {
          communityAvg10 = avg10FromRatings(ratings)
        }
      }
    }

    const scoreLabel =
      !actor || !movie
        ? "Catalog page pending"
        : signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX &&
            communityAvg10 != null
          ? `${communityAvg10}/10 · ${signedInCount} signed-in`
          : "Not enough signed-in ratings yet"

    out.push({
      ...nom,
      ratePath,
      actorPath,
      moviePath,
      signedInCount,
      communityAvg10:
        signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX ? communityAvg10 : null,
      scoreLabel,
    })
  }

  return out
}
