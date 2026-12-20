"use client"

import { useCallback, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { FixedFillImage } from "@/components/media/FixedFillImage"
import { motion } from "framer-motion"
import { PerformanceRatingClientWrapper } from "@/components/rating/PerformanceRatingClientWrapper"
import { RatePageLayout } from "@/components/layout/RatePageLayout"
import { ratingsApi } from "@/lib/api"
import { useTurnstileToken } from "@/hooks/useTurnstileToken"
import { upgradePosterThumbRes } from "@/components/poster/PosterRails"
import { upgradeActorImageRes } from "@/lib/tmdb"
import {
  RATING_ONBOARDING_PATH,
  RATING_ONBOARDING_TARGET,
  progressTowardRatingOnboarding,
  type RatingOnboardingCandidate,
} from "@/lib/rating-onboarding-shared"

type Props = {
  initialCandidates: RatingOnboardingCandidate[]
  initialRatingCount: number
  destination?: string
}

const GOLD = "linear-gradient(135deg, #FFE55C 0%, #FFD700 40%, #FFA500 85%, #FF8C00 100%)"
const DISPLAY = 'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif'

export default function RateOnboardingClient({
  initialCandidates,
  initialRatingCount,
  destination = "/dashboard",
}: Props) {
  const router = useRouter()
  const { getTurnstileToken } = useTurnstileToken()
  const [candidates, setCandidates] = useState(initialCandidates)
  const [ratingCount, setRatingCount] = useState(initialRatingCount)
  const [active, setActive] = useState<RatingOnboardingCandidate | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const progress = useMemo(
    () => progressTowardRatingOnboarding(ratingCount),
    [ratingCount],
  )

  const finishOnboarding = useCallback(
    async (skipped: boolean) => {
      if (finishing) return
      setFinishing(true)
      setError(null)
      try {
        await fetch("/api/onboarding/rating", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ skipped }),
        })
      } catch (err) {
        console.error("Failed to mark rating onboarding done:", err)
      } finally {
        router.replace(destination)
        router.refresh()
      }
    },
    [destination, finishing, router],
  )

  const handleSubmit = useCallback(
    async (ratingData: {
      emotionalDepth: number
      believability: number
      technicalSkill: number
      screenPresence: number
      chemistry: number
      comment?: string
      isSpoiler?: boolean
      turnstileToken?: string | null
      website?: string
    }) => {
      if (!active) return
      setSubmitting(true)
      setError(null)
      try {
        let turnstileToken = ratingData.turnstileToken || ""
        if (!turnstileToken) {
          try {
            turnstileToken = await getTurnstileToken()
          } catch (turnstileError) {
            console.error("Failed to get Turnstile token:", turnstileError)
            throw new Error("Verification failed. Please try again.")
          }
        }
        await ratingsApi.create({
          actorId: active.actorId,
          movieId: active.movieId,
          emotionalRangeDepth: ratingData.emotionalDepth,
          characterBelievability: ratingData.believability,
          technicalSkill: ratingData.technicalSkill,
          screenPresence: ratingData.screenPresence,
          chemistryInteraction: ratingData.chemistry,
          comment: ratingData.comment || undefined,
          isSpoiler: Boolean(ratingData.isSpoiler),
          turnstileToken,
        })
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to submit rating. Please try again."
        setError(message)
        throw err
      } finally {
        setSubmitting(false)
      }
    },
    [active, getTurnstileToken],
  )

  const handleSuccess = useCallback(() => {
    if (!active) return
    const key = `${active.actorId}:${active.movieId}`
    setCandidates((prev) => prev.filter((c) => `${c.actorId}:${c.movieId}` !== key))
    setRatingCount((prev) => {
      const next = prev + 1
      if (next >= RATING_ONBOARDING_TARGET) {
        // Defer so the success flash can paint briefly, then exit the flow.
        window.setTimeout(() => {
          void finishOnboarding(false)
        }, 600)
      }
      return next
    })
    window.setTimeout(() => setActive(null), 500)
  }, [active, finishOnboarding])

  if (active) {
    return (
      <RatePageLayout onBack={() => setActive(null)}>
        <div className="pt-14 sm:pt-16">
          <div className="mx-auto max-w-lg px-4 mb-2 flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-white/60" style={{ fontFamily: DISPLAY }}>
              Rate 3 · {progress.count}/{progress.target}
            </p>
            <button
              type="button"
              onClick={() => void finishOnboarding(true)}
              disabled={finishing}
              className="text-xs sm:text-sm text-white/50 hover:text-white/80 underline-offset-2 hover:underline disabled:opacity-50"
            >
              Skip
            </button>
          </div>
          {error ? (
            <p className="mx-auto max-w-lg px-4 mb-3 text-sm text-red-400">{error}</p>
          ) : null}
          <PerformanceRatingClientWrapper
            key={`${active.actorId}-${active.movieId}`}
            performance={{
              id: active.id,
              actor: {
                id: active.actor.id,
                name: active.actor.name,
                imageUrl: active.actor.imageUrl ?? undefined,
                slug: active.actor.slug ?? undefined,
              },
              movie: {
                id: active.movie.id,
                title: active.movie.title,
                year: active.movie.year,
                slug: active.movie.slug ?? undefined,
                posterUrl: active.movie.posterUrl,
              },
              emotionalRangeDepth: 0,
              characterBelievability: 0,
              technicalSkill: 0,
              screenPresence: 0,
              chemistryInteraction: 0,
              user: { name: "", email: "" },
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }}
            onSubmit={handleSubmit}
            submitting={submitting}
            onSuccess={handleSuccess}
          />
        </div>
      </RatePageLayout>
    )
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-80"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(212,175,55,0.18), transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-3xl px-4 pt-8 pb-16 sm:pt-12 sm:pb-20">
        <div className="flex items-start justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <p className="text-[11px] sm:text-xs tracking-[0.18em] uppercase text-[#D4AF37]/mb-2">
              Welcome
            </p>
            <h1
              className="text-3xl sm:text-4xl font-semibold tracking-tight text-white"
              style={{ fontFamily: DISPLAY }}
            >
              Rate 3 performances
            </h1>
            <p className="mt-2 text-sm sm:text-base text-white/55 max-w-md">
              Pick ones you know. Your ratings shape the community scores.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void finishOnboarding(true)}
            disabled={finishing}
            className="shrink-0 mt-1 px-3 py-2 text-sm text-white/55 hover:text-white border border-white/[0.08] rounded-md hover:bg-white/[0.04] transition-colors disabled:opacity-50"
          >
            Skip
          </button>
        </div>

        <div className="mb-6 sm:mb-8">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-white/70" style={{ fontFamily: DISPLAY }}>
              Progress
            </span>
            <span className="tabular-nums text-[#FFD700]">
              {progress.count}/{progress.target}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: GOLD }}
              initial={false}
              animate={{
                width: `${(progress.count / progress.target) * 100}%`,
              }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            />
          </div>
        </div>

        {candidates.length === 0 ? (
          <div className="rounded-md border border-white/[0.08] bg-[#0d0d0d] p-6 text-center space-y-4">
            <p className="text-white/70 text-sm">
              No more suggested performances right now. You can skip and explore the catalog anytime.
            </p>
            <button
              type="button"
              onClick={() => void finishOnboarding(true)}
              disabled={finishing}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-md text-black text-sm font-medium disabled:opacity-50"
              style={{ background: GOLD }}
            >
              Continue to app
            </button>
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {candidates.map((c, index) => {
              const poster = upgradePosterThumbRes(c.movie.posterUrl)
              const face = upgradeActorImageRes(c.actor.imageUrl)
              const label = c.character
                ? `${c.actor.name} as ${c.character} — ${c.movie.title}`
                : `${c.actor.name} — ${c.movie.title}`
              return (
                <li key={`${c.actorId}-${c.movieId}`}>
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(index * 0.04, 0.3) }}
                    onClick={() => {
                      setError(null)
                      setActive(c)
                    }}
                    className="group w-full text-left rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]/focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    aria-label={`Rate ${label}`}
                  >
                    <div className="relative aspect-[2/3] overflow-hidden bg-[#141414] ring-1 ring-white/[0.08] group-hover:ring-[#FFD700]/40 transition-all">
                      {poster ? (
                        <FixedFillImage
                          src={poster}
                          alt=""
                          width={220}
                          height={330}
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : face ? (
                        <FixedFillImage
                          src={face}
                          alt=""
                          width={220}
                          height={330}
                          className="object-cover object-top"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-white/30 text-xs p-2 text-center">
                          {c.movie.title}
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-10 pb-2.5 px-2.5">
                        <p className="text-[11px] sm:text-xs font-medium text-white truncate">
                          {c.actor.name}
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-white/55 truncate">
                          {c.movie.title}
                          {c.movie.year ? ` (${c.movie.year})` : ""}
                        </p>
                      </div>
                    </div>
                  </motion.button>
                </li>
              )
            })}
          </ul>
        )}

        <p className="mt-8 text-center text-xs text-white/35">
          You can skip anytime — this only shows once.
          <span className="sr-only"> Path: {RATING_ONBOARDING_PATH}</span>
        </p>
      </div>
    </div>
  )
}
