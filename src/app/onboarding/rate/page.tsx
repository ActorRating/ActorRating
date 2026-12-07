import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { resolveUser } from "@/lib/auth/resolveUser"
import {
  getRatingOnboardingCandidates,
  getRatingOnboardingState,
  RATING_ONBOARDING_PATH,
} from "@/lib/rating-onboarding"
import RateOnboardingClient from "./RateOnboardingClient"

export const dynamic = "force-dynamic"

/**
 * Post-signup "Rate 3 performances" onboarding.
 * Shown once for users created after the feature launch; Skip always available.
 */
export default async function OnboardingRatePage() {
  const session = await auth()
  const result = await resolveUser(session)

  if (result.status !== "authenticated") {
    redirect(`/auth/signin?callbackUrl=${encodeURIComponent(RATING_ONBOARDING_PATH)}`)
  }

  if (result.needsOnboarding) {
    redirect("/auth/finish-account")
  }

  const state = await getRatingOnboardingState(result.user.id)
  if (!state.shouldShow) {
    redirect("/dashboard")
  }

  const candidates = await getRatingOnboardingCandidates(result.user.id)

  return (
    <RateOnboardingClient
      initialCandidates={candidates}
      initialRatingCount={state.ratingCount}
      destination="/dashboard"
    />
  )
}
