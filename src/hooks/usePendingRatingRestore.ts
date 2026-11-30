"use client"

import { useEffect, useRef } from "react"
import { useSession } from "@/components/providers/SessionProvider"

/**
 * Client-side safeguard: auto-submit pendingRating after sign-in if the user
 * didn't land on /auth/signup-success or /auth/signin-success.
 *
 * This handles edge cases where:
 * - User bookmarks the rate page while signed in
 * - User closes tab during OAuth and returns later
 * - Browser back button after OAuth
 *
 * Deduplicated: only submits once per pendingRating timestamp to prevent
 * double submissions if the success page already handled it.
 *
 * If pendingRating still exists in localStorage when this hook runs, it means
 * the success pages haven't cleared it yet, so we submit it here.
 */
export function usePendingRatingRestore(params: {
  actorId: string | undefined
  movieId: string | undefined
  onSubmit: (ratingData: {
    emotionalDepth: number
    believability: number
    technicalSkill: number
    screenPresence: number
    chemistry: number
    comment?: string
  }) => Promise<void>
}) {
  const { user, loading } = useSession()
  const restoredTimestampRef = useRef<string | null>(null)
  const { actorId, movieId, onSubmit } = params

  useEffect(() => {
    // Wait for session to be initialized and user to be signed in
    if (loading || !user) return

    // Only check on this specific rate page
    if (!actorId || !movieId) return

    const restoreAndSubmit = async () => {
      try {
        const pendingRating = localStorage.getItem("pendingRating")
        if (!pendingRating) return

        const ratingData = JSON.parse(pendingRating)

        // Check if this pendingRating matches the current page
        if (
          ratingData.actorId !== actorId ||
          ratingData.movieId !== movieId
        ) {
          return
        }

        // Deduplicate: only restore once per timestamp
        const timestamp = ratingData.timestamp || "unknown"
        if (restoredTimestampRef.current === timestamp) {
          return
        }

        console.log(
          "[usePendingRatingRestore] Found matching pendingRating, auto-submitting..."
        )

        restoredTimestampRef.current = timestamp

        // Extract slider values from stored rating
        const sliderValues = {
          emotionalDepth:
            ratingData.emotionalRangeDepth ?? ratingData.emotionalDepth,
          believability:
            ratingData.characterBelievability ?? ratingData.believability,
          technicalSkill: ratingData.technicalSkill,
          screenPresence: ratingData.screenPresence,
          chemistry: ratingData.chemistryInteraction ?? ratingData.chemistry,
          comment: ratingData.comment,
        }

        // Submit the rating
        await onSubmit(sliderValues)

        // Clear pendingRating after successful submission
        localStorage.removeItem("pendingRating")
        console.log(
          "[usePendingRatingRestore] Rating submitted and pendingRating cleared"
        )
      } catch (err) {
        console.error(
          "[usePendingRatingRestore] Failed to restore and submit pendingRating:",
          err
        )
        // Don't clear pendingRating on error - user can try again
      }
    }

    void restoreAndSubmit()
  }, [user, loading, actorId, movieId, onSubmit])
}
