/**
 * Client-safe helpers for post-signup "Rate 3" onboarding (no server-only imports).
 */

export const RATING_ONBOARDING_LAUNCHED_AT = new Date("2026-12-07T00:00:00.000Z")

export const RATING_ONBOARDING_TARGET = 3

export const RATING_ONBOARDING_PATH = "/onboarding/rate"

export type RatingOnboardingCandidate = {
  id: string
  actorId: string
  movieId: string
  character: string | null
  actor: {
    id: string
    name: string
    imageUrl: string | null
    slug: string | null
  }
  movie: {
    id: string
    title: string
    year: number
    slug: string | null
    posterUrl: string | null
  }
  averageRating: number | null
  ratingCount: number
}

export function isEligibleForRatingOnboarding(input: {
  ratingOnboardingCompletedAt: Date | string | null
  createdAt: Date | string
}): boolean {
  if (input.ratingOnboardingCompletedAt) return false
  const created =
    input.createdAt instanceof Date ? input.createdAt : new Date(input.createdAt)
  return created.getTime() >= RATING_ONBOARDING_LAUNCHED_AT.getTime()
}

export function progressTowardRatingOnboarding(ratingCount: number): {
  count: number
  target: number
  complete: boolean
} {
  const count = Math.max(0, Math.floor(ratingCount))
  return {
    count: Math.min(count, RATING_ONBOARDING_TARGET),
    target: RATING_ONBOARDING_TARGET,
    complete: count >= RATING_ONBOARDING_TARGET,
  }
}
