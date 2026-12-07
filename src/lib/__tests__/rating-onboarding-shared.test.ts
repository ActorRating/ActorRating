import {
  RATING_ONBOARDING_LAUNCHED_AT,
  RATING_ONBOARDING_TARGET,
  isEligibleForRatingOnboarding,
  progressTowardRatingOnboarding,
} from "@/lib/rating-onboarding-shared"

describe("rating onboarding shared helpers", () => {
  describe("isEligibleForRatingOnboarding", () => {
    it("returns false when already completed or skipped", () => {
      expect(
        isEligibleForRatingOnboarding({
          ratingOnboardingCompletedAt: new Date("2026-12-08T00:00:00.000Z"),
          createdAt: new Date("2026-12-08T00:00:00.000Z"),
        }),
      ).toBe(false)
    })

    it("returns false for users created before the launch cutoff", () => {
      const before = new Date(RATING_ONBOARDING_LAUNCHED_AT.getTime() - 60_000)
      expect(
        isEligibleForRatingOnboarding({
          ratingOnboardingCompletedAt: null,
          createdAt: before,
        }),
      ).toBe(false)
    })

    it("returns true for new users after launch who have not finished", () => {
      const after = new Date(RATING_ONBOARDING_LAUNCHED_AT.getTime() + 60_000)
      expect(
        isEligibleForRatingOnboarding({
          ratingOnboardingCompletedAt: null,
          createdAt: after,
        }),
      ).toBe(true)
    })

    it("accepts ISO string dates", () => {
      expect(
        isEligibleForRatingOnboarding({
          ratingOnboardingCompletedAt: null,
          createdAt: "2026-12-08T12:00:00.000Z",
        }),
      ).toBe(true)
    })
  })

  describe("progressTowardRatingOnboarding", () => {
    it("caps displayed count at the target", () => {
      expect(progressTowardRatingOnboarding(0)).toEqual({
        count: 0,
        target: RATING_ONBOARDING_TARGET,
        complete: false,
      })
      expect(progressTowardRatingOnboarding(2)).toEqual({
        count: 2,
        target: RATING_ONBOARDING_TARGET,
        complete: false,
      })
      expect(progressTowardRatingOnboarding(3)).toEqual({
        count: 3,
        target: RATING_ONBOARDING_TARGET,
        complete: true,
      })
      expect(progressTowardRatingOnboarding(10)).toEqual({
        count: 3,
        target: RATING_ONBOARDING_TARGET,
        complete: true,
      })
    })
  })
})
