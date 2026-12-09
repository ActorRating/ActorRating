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
import { getCommunityStatsForPair } from "@/lib/ratings/community-stats"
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

function unenriched(nom: AwardsNominee): EnrichedAwardsNominee {
  return {
    ...nom,
    ratePath: null,
    actorPath: null,
    moviePath: null,
    signedInCount: 0,
    communityAvg10: null,
    scoreLabel: "Not enough signed-in ratings yet",
  }
}

async function enrichOne(
  prisma: PrismaClient,
  nom: AwardsNominee,
): Promise<EnrichedAwardsNominee> {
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
    const stats = await getCommunityStatsForPair(prisma, actor.id, movie.id)
    signedInCount = stats.count
    if (
      signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX &&
      stats.avg10 != null
    ) {
      communityAvg10 = stats.avg10
    }
  }

  const scoreLabel =
    !actor || !movie
      ? "Catalog page pending"
      : signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX &&
          communityAvg10 != null
        ? `${communityAvg10}/10 · ${signedInCount} signed-in`
        : "Not enough signed-in ratings yet"

  return {
    ...nom,
    ratePath,
    actorPath,
    moviePath,
    signedInCount,
    communityAvg10:
      signedInCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX ? communityAvg10 : null,
    scoreLabel,
  }
}

export async function enrichAwardsNominees(
  prisma: PrismaClient,
  nominees: AwardsNominee[],
): Promise<EnrichedAwardsNominee[]> {
  const out: EnrichedAwardsNominee[] = []

  for (const nom of nominees) {
    try {
      out.push(await enrichOne(prisma, nom))
    } catch (error) {
      console.error(
        "[awards] nominee score lookup failed; rendering without community data",
        nom.actorSlug,
        nom.movieSlug,
        error,
      )
      out.push(unenriched(nom))
    }
  }

  return out
}
