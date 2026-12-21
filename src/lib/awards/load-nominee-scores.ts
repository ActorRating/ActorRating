/**
 * Enrich awards nominees with signed-in community averages (server-only).
 * Never returns guest ratings. Score shown only when signedInCount >= 3.
 * Rate/actor/movie hrefs are only set when the catalog rows exist.
 *
 * Ratings are stored by actorId + movieId (Rating has no performanceId).
 * A database error degrades that nominee to “no score” so `next build`
 * prerender cannot fail the deploy.
 */
import "server-only"
import type { PrismaClient } from "@prisma/client"
import { MIN_COMMUNITY_RATINGS_FOR_INDEX } from "@/lib/rate-page-seo"
import {
  computeCommunityStatsFromRatings,
  type CommunityStatField,
} from "@/lib/ratings/community-stats"
import type { AwardsNominee } from "@/lib/awards/types"

export type EnrichedAwardsNominee = AwardsNominee & {
  ratePath: string | null
  actorPath: string | null
  moviePath: string | null
  actorImageUrl: string | null
  moviePosterUrl: string | null
  signedInCount: number
  /** Community average /10 when signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX. */
  communityAvg10: number | null
  scoreLabel: string
}

function unenriched(nom: AwardsNominee): EnrichedAwardsNominee {
  return {
    ...nom,
    ratePath: null,
    actorPath: null,
    moviePath: null,
    actorImageUrl: null,
    moviePosterUrl: null,
    signedInCount: 0,
    communityAvg10: null,
    scoreLabel: "Not enough signed-in ratings yet",
  }
}

const RATING_SELECT = {
  actorId: true,
  movieId: true,
  emotionalRangeDepth: true,
  characterBelievability: true,
  technicalSkill: true,
  screenPresence: true,
  chemistryInteraction: true,
  updatedAt: true,
} as const

type RatingRow = {
  actorId: string
  movieId: string
} & Partial<Record<CommunityStatField, number | null>> & {
  updatedAt?: Date | null
}

export async function enrichAwardsNominees(
  prisma: PrismaClient,
  nominees: AwardsNominee[],
): Promise<EnrichedAwardsNominee[]> {
  if (nominees.length === 0) return []

  try {
    const actorSlugs = [
      ...new Set(
        nominees.map((nom) => nom.actorSlug).filter((slug): slug is string => Boolean(slug)),
      ),
    ]
    const movieSlugs = [
      ...new Set(
        nominees.map((nom) => nom.movieSlug).filter((slug): slug is string => Boolean(slug)),
      ),
    ]

    const [actors, movies] = await Promise.all([
      actorSlugs.length
        ? prisma.actor.findMany({
            where: { slug: { in: actorSlugs } },
            select: { id: true, slug: true, imageUrl: true },
          })
        : [],
      movieSlugs.length
        ? prisma.movie.findMany({
            where: { slug: { in: movieSlugs } },
            select: { id: true, slug: true, posterUrl: true },
          })
        : [],
    ])

    const actorBySlug = new Map(
      actors.filter((row) => row.slug).map((row) => [row.slug as string, row]),
    )
    const movieBySlug = new Map(
      movies.filter((row) => row.slug).map((row) => [row.slug as string, row]),
    )

    const pairs: Array<{ actorId: string; movieId: string }> = []
    const seen = new Set<string>()
    for (const nom of nominees) {
      if (!nom.actorSlug || !nom.movieSlug) continue
      const actor = actorBySlug.get(nom.actorSlug)
      const movie = movieBySlug.get(nom.movieSlug)
      if (!actor || !movie) continue
      const key = `${actor.id}:${movie.id}`
      if (seen.has(key)) continue
      seen.add(key)
      pairs.push({ actorId: actor.id, movieId: movie.id })
    }

    const ratingsByPair = new Map<string, RatingRow[]>()
    if (pairs.length > 0) {
      const ratings = (await prisma.rating.findMany({
        where: { userId: { not: null }, OR: pairs },
        select: RATING_SELECT,
      })) as RatingRow[]
      for (const rating of ratings) {
        const key = `${rating.actorId}:${rating.movieId}`
        const list = ratingsByPair.get(key)
        if (list) list.push(rating)
        else ratingsByPair.set(key, [rating])
      }
    }

    return nominees.map((nom) => {
      const actor = nom.actorSlug ? actorBySlug.get(nom.actorSlug) : undefined
      const movie = nom.movieSlug ? movieBySlug.get(nom.movieSlug) : undefined
      const actorImageUrl = actor?.imageUrl ?? null
      const moviePosterUrl = movie?.posterUrl ?? null
      const actorPath = actor && nom.actorSlug ? `/actors/${nom.actorSlug}` : null
      const moviePath = movie && nom.movieSlug ? `/movies/${nom.movieSlug}` : null

      if (!actor || !movie || !nom.actorSlug || !nom.movieSlug) {
        return {
          ...unenriched(nom),
          actorImageUrl,
          moviePosterUrl,
          actorPath,
          moviePath,
          scoreLabel: "Catalog page pending",
        }
      }

      const stats = computeCommunityStatsFromRatings(
        ratingsByPair.get(`${actor.id}:${movie.id}`) ?? [],
      )
      const signedInCount = stats.count
      const communityAvg10 =
        signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX && stats.avg10 != null
          ? stats.avg10
          : null
      const scoreLabel =
        communityAvg10 != null
          ? `${communityAvg10}/10 · ${signedInCount} signed-in`
          : "Not enough signed-in ratings yet"

      return {
        ...nom,
        ratePath: `/rate/${nom.movieSlug}/${nom.actorSlug}`,
        actorPath,
        moviePath,
        actorImageUrl,
        moviePosterUrl,
        signedInCount,
        communityAvg10,
        scoreLabel,
      }
    })
  } catch (error) {
    console.error(
      "[awards] nominee score lookup failed; rendering without community data",
      error,
    )
    return nominees.map(unenriched)
  }
}
