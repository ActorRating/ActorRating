/**
 * Post-signup "Rate 3 performances" onboarding (server).
 * Separate from account setup (`onboardingCompleted` / finish-account).
 */

import "server-only"

import { prisma } from "@/lib/prisma"
import { loadLandingRails } from "@/lib/landing-daily-rails"
import type { EnrichedPerformance } from "@/lib/performances-by-lookup"
import {
  RATING_ONBOARDING_PATH,
  isEligibleForRatingOnboarding,
  progressTowardRatingOnboarding,
  type RatingOnboardingCandidate,
} from "@/lib/rating-onboarding-shared"

export {
  RATING_ONBOARDING_LAUNCHED_AT,
  RATING_ONBOARDING_PATH,
  RATING_ONBOARDING_TARGET,
  isEligibleForRatingOnboarding,
  progressTowardRatingOnboarding,
  type RatingOnboardingCandidate,
} from "@/lib/rating-onboarding-shared"

function toCandidate(p: EnrichedPerformance): RatingOnboardingCandidate {
  return {
    id: p.id,
    actorId: p.actorId,
    movieId: p.movieId,
    character: p.character,
    actor: {
      id: p.actor.id,
      name: p.actor.name,
      imageUrl: p.actor.imageUrl ?? null,
      slug: p.actor.slug,
    },
    movie: {
      id: p.movie.id,
      title: p.movie.title,
      year: p.movie.year,
      slug: p.movie.slug,
      posterUrl: p.movie.posterUrl ?? null,
    },
    averageRating: p.averageRating,
    ratingCount: p.ratingCount,
  }
}

/** Popular / recent / legendary rails, excluding performances the user already rated. */
export async function getRatingOnboardingCandidates(
  userId: string,
  take = 12,
): Promise<RatingOnboardingCandidate[]> {
  const [rails, rated] = await Promise.all([
    loadLandingRails(),
    prisma.rating.findMany({
      where: { userId },
      select: { actorId: true, movieId: true },
    }),
  ])

  const ratedKeys = new Set(rated.map((r) => `${r.actorId}:${r.movieId}`))
  const pool = [...rails.popular, ...rails.recent, ...rails.legendary]
  const out: RatingOnboardingCandidate[] = []
  const seen = new Set<string>()

  for (const p of pool) {
    const key = `${p.actorId}:${p.movieId}`
    if (seen.has(key) || ratedKeys.has(key)) continue
    if (!p.actor?.name || !p.movie?.title) continue
    seen.add(key)
    out.push(toCandidate(p))
    if (out.length >= take) break
  }

  return out
}

export async function getRatingOnboardingState(userId: string): Promise<{
  eligible: boolean
  completedAt: Date | null
  ratingCount: number
  progress: ReturnType<typeof progressTowardRatingOnboarding>
  shouldShow: boolean
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      createdAt: true,
      ratingOnboardingCompletedAt: true,
      _count: { select: { ratings: true } },
    },
  })

  if (!user) {
    return {
      eligible: false,
      completedAt: null,
      ratingCount: 0,
      progress: progressTowardRatingOnboarding(0),
      shouldShow: false,
    }
  }

  const ratingCount = user._count.ratings
  const progress = progressTowardRatingOnboarding(ratingCount)
  const eligible = isEligibleForRatingOnboarding({
    ratingOnboardingCompletedAt: user.ratingOnboardingCompletedAt,
    createdAt: user.createdAt,
  })

  // Already hit the target → mark complete lazily so they aren't bounced again.
  if (eligible && progress.complete) {
    await markRatingOnboardingDone(userId)
    return {
      eligible: false,
      completedAt: new Date(),
      ratingCount,
      progress,
      shouldShow: false,
    }
  }

  return {
    eligible,
    completedAt: user.ratingOnboardingCompletedAt,
    ratingCount,
    progress,
    shouldShow: eligible,
  }
}

export async function markRatingOnboardingDone(userId: string): Promise<void> {
  await prisma.user.updateMany({
    where: {
      id: userId,
      ratingOnboardingCompletedAt: null,
    },
    data: {
      ratingOnboardingCompletedAt: new Date(),
    },
  })
}

export function ratingOnboardingRedirectPath(): string {
  return RATING_ONBOARDING_PATH
}
