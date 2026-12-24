/**
 * Client component for slug-based rate page: /rate/[movieSlug]/[actorSlug]
 * Server wrapper in page.tsx resolves data, 301s to slug URLs, and calls notFound() when invalid.
 */

"use client"

import { useParams, useRouter } from 'next/navigation'
import React, { useEffect, useState, useCallback, useRef } from 'react'
import { Actor, Movie } from '@/types'
import { PerformanceRatingClientWrapper } from '@/components/rating/PerformanceRatingClientWrapper'
import { RatePageLayout } from '@/components/layout/RatePageLayout'
import { useSession } from '@/components/providers/SessionProvider'
import { ratingsApi } from '@/lib/api'
import { useTurnstileToken } from '@/hooks/useTurnstileToken'
import { SignUpToSaveModal } from '@/components/auth/SignUpToSaveModal'
import { PerformanceSEOContent } from '@/components/seo/PerformanceSEOContent'
import { BouncingBallsLoader } from '@/components/ui/BouncingBallsLoader'
import { useGuestRatings } from '@/hooks/useGuestRatings'
import { usePendingRatingRestore } from '@/hooks/usePendingRatingRestore'
import { trackPerformanceViewed } from '@/lib/analytics'
import type { CommunityStatsResult } from '@/lib/ratings/community-stats'
import { ShareSaveCard } from '@/components/share/ShareSaveCard'
import { scorecardDownloadName, scorecardImagePath } from '@/lib/share/cardUrls'

type RatePageClientProps = {
  initialMovie?: Movie | null
  initialActor?: Actor | null
  /** TMDB-derived movie vote_average copied onto this performance (0–10). Not community data. */
  initialSeededAggregateScore?: number | null
  /** Signed-in community stats from the same query as GET /api/ratings/community-stats. */
  initialCommunityStats?: CommunityStatsResult | null
}

type RateFormBoundaryProps = {
  children: React.ReactNode
}

type RateFormBoundaryState = {
  hasError: boolean
}

class RateFormErrorBoundary extends React.Component<RateFormBoundaryProps, RateFormBoundaryState> {
  state: RateFormBoundaryState = { hasError: false }

  static getDerivedStateFromError(): RateFormBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Rate form crashed:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-white text-xl mb-4">Couldn&apos;t load the rating form.</p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-[#FFD700] text-black rounded-md hover:bg-[#FFC700] transition"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function RatePageClient({
  initialMovie = null,
  initialActor = null,
  initialSeededAggregateScore = null,
  initialCommunityStats = null,
}: RatePageClientProps) {
  const params = useParams()
  const router = useRouter()
  const { user, loading: authLoading } = useSession()
  /** NextAuth can replace `session.user` by reference on refetch — avoid effect churn / stuck rating gate. */
  const sessionUserKey = user?.id ?? user?.email ?? ''
  const [loading, setLoading] = useState(!initialMovie || !initialActor)
  const [actor, setActor] = useState<Actor | null>(initialActor)
  const [movie, setMovie] = useState<Movie | null>(initialMovie)
  const [seededAggregateScore] = useState<number | null>(
    typeof initialSeededAggregateScore === "number" ? initialSeededAggregateScore : null,
  )
  const [communityAvg10, setCommunityAvg10] = useState<number | null>(
    initialCommunityStats?.avg10 ?? null,
  )
  const [communityRatingCount, setCommunityRatingCount] = useState<number | null>(
    typeof initialCommunityStats?.count === 'number' && initialCommunityStats.count > 0
      ? initialCommunityStats.count
      : null,
  )
  const [communityDimensions, setCommunityDimensions] = useState<{
    emotionalRangeDepth: number | null
    characterBelievability: number | null
    technicalSkill: number | null
    screenPresence: number | null
    chemistryInteraction: number | null
  } | null>(
    initialCommunityStats && 'dimensions' in initialCommunityStats
      ? initialCommunityStats.dimensions
      : null,
  )
  const [movieCast, setMovieCast] = useState<Array<{
    actorId: string
    actorName: string
    actorSlug: string | null
    actorImageUrl: string | null
    movieSlug: string | null
  }>>([])

  const [userExistingRating, setUserExistingRating] = useState<{
    id: string
    emotionalDepth: number
    believability: number
    technicalSkill: number
    screenPresence: number
    chemistry: number
    comment?: string
    isSpoiler?: boolean
  } | null>(null)
  // When true, we've finished checking for an existing rating (so form can show with correct initialRating)
  const [ratingCheckDone, setRatingCheckDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [ratingSubmitted, setRatingSubmitted] = useState(false)
  const [showSignUpModal, setShowSignUpModal] = useState(false)
  const [pendingRatingData, setPendingRatingData] = useState<{
    emotionalDepth: number
    believability: number
    technicalSkill: number
    screenPresence: number
    chemistry: number
    actorId: string
    movieId: string
    actorName: string
    movieTitle: string
    movieYear: number
    comment: string
  } | null>(null)
  const { getTurnstileToken } = useTurnstileToken()
  const { count: guestCount, addRating: addGuestRating } = useGuestRatings()
  const hasTrackedPerformanceViewed = useRef(false)

  const handleSubmit = useCallback(async (ratingData: {
    emotionalDepth: number
    believability: number
    technicalSkill: number
    screenPresence: number
    chemistry: number
    comment?: string
    isSpoiler?: boolean
    turnstileToken?: string | null
    website?: string
  }): Promise<void> => {
    if (!actor || !movie) return Promise.resolve()

    if (!user) {
      setSubmitting(true)
      try {
        const res = await fetch('/api/ratings/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            actorId: actor.id,
            movieId: movie.id,
            emotionalRangeDepth: ratingData.emotionalDepth,
            characterBelievability: ratingData.believability,
            technicalSkill: ratingData.technicalSkill,
            screenPresence: ratingData.screenPresence,
            chemistryInteraction: ratingData.chemistry,
            turnstileToken: ratingData.turnstileToken,
            website: ratingData.website ?? '',
          }),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || 'Guest rating failed')
        }
        addGuestRating({
          actorId: actor.id,
          movieId: movie.id,
          actorName: actor.name,
          movieTitle: movie.title,
          movieYear: movie.year,
          emotionalRangeDepth: ratingData.emotionalDepth,
          characterBelievability: ratingData.believability,
          technicalSkill: ratingData.technicalSkill,
          screenPresence: ratingData.screenPresence,
          chemistryInteraction: ratingData.chemistry,
          timestamp: new Date().toISOString(),
        })
      } catch (err: unknown) {
        console.error('Failed to submit guest rating:', err)
        throw err
      } finally {
        setSubmitting(false)
      }
      return
    }

    // ── Authenticated path ────────────────────────────────────────────────
    setSubmitting(true)
    try {
      if (userExistingRating?.id) {
        await ratingsApi.update(userExistingRating.id, {
          emotionalRangeDepth: ratingData.emotionalDepth,
          characterBelievability: ratingData.believability,
          technicalSkill: ratingData.technicalSkill,
          screenPresence: ratingData.screenPresence,
          chemistryInteraction: ratingData.chemistry,
          comment: ratingData.comment || undefined,
          isSpoiler: Boolean(ratingData.isSpoiler),
        })
      } else {
        let turnstileToken = ''
        try {
          turnstileToken = await getTurnstileToken()
        } catch (turnstileError) {
          console.error('Failed to get Turnstile token:', turnstileError)
          throw new Error('Verification failed. Please try again.')
        }
        await ratingsApi.create({
          actorId: actor.id,
          movieId: movie.id,
          emotionalRangeDepth: ratingData.emotionalDepth,
          characterBelievability: ratingData.believability,
          technicalSkill: ratingData.technicalSkill,
          screenPresence: ratingData.screenPresence,
          chemistryInteraction: ratingData.chemistry,
          comment: ratingData.comment || undefined,
          isSpoiler: Boolean(ratingData.isSpoiler),
          turnstileToken,
        })
      }
    } catch (err: unknown) {
      console.error('Failed to submit rating:', err)
      setError(err instanceof Error ? err.message : 'Failed to submit rating. Please try again.')
      throw err
    } finally {
      setSubmitting(false)
    }
  }, [
    actor,
    movie,
    user,
    userExistingRating,
    getTurnstileToken,
    addGuestRating,
  ])

  // Safeguard: auto-submit pendingRating if user signs in and returns to this page
  // without going through /auth/signup-success or /auth/signin-success
  usePendingRatingRestore({
    actorId: actor?.id,
    movieId: movie?.id,
    onSubmit: handleSubmit,
  })

  useEffect(() => {
    if (authLoading || !actor || !movie || hasTrackedPerformanceViewed.current) return
    hasTrackedPerformanceViewed.current = true
    trackPerformanceViewed({
      actor: actor.name,
      movie: movie.title,
      year: movie.year,
      auth_status: sessionUserKey ? "authenticated" : "guest",
    })
  }, [authLoading, actor, movie, sessionUserKey])

  // Always load at top: on mount (client nav) and when content finishes loading (so top is visible before demo scroll)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (!loading) window.scrollTo(0, 0)
  }, [loading])

  useEffect(() => {
    if (initialMovie && initialActor) return
    const movieSlug = params?.movieSlug as string
    const actorSlug = params?.actorSlug as string
    if (!movieSlug || !actorSlug) {
      router.push('/search')
      return
    }
    let cancelled = false
    Promise.all([
      fetch(`/api/movies/${movieSlug}`),
      fetch(`/api/actors/${actorSlug}?minimal=true`)
    ]).then(([movieResponse, actorResponse]) => {
      if (cancelled) return
      if (!movieResponse.ok || !actorResponse.ok) {
        router.push(`/search?error=notfound&movie=${encodeURIComponent(movieSlug)}&actor=${encodeURIComponent(actorSlug)}`)
        return
      }
      return Promise.all([movieResponse.json(), actorResponse.json()])
    }).then((data) => {
      if (cancelled || !data) return
      const [movieData, actorData] = data
      setMovie({
        id: movieData.id,
        title: movieData.title,
        year: movieData.year,
        director: movieData.director || 'Unknown',
        slug: movieData.slug,
        posterUrl: movieData.posterUrl ?? undefined,
        createdAt: movieData.createdAt || new Date().toISOString(),
        updatedAt: movieData.updatedAt || new Date().toISOString(),
      })
      setActor({
        id: actorData.id,
        name: actorData.name,
        imageUrl: actorData.imageUrl,
        slug: actorData.slug,
        createdAt: actorData.createdAt || new Date().toISOString(),
        updatedAt: actorData.updatedAt || new Date().toISOString(),
      })
      setLoading(false)
    }).catch((error) => {
      if (!cancelled) {
        console.error('Error fetching data:', error)
        router.push('/search?error=loadfailed')
      }
    })
    return () => { cancelled = true }
  }, [params?.movieSlug, params?.actorSlug, router, initialMovie, initialActor])

  useEffect(() => {
    // Use direct-ID GET endpoint — much faster than the name-based POST lookup.
    // actor.id and movie.id come from initialActor/initialMovie props so this
    // runs on the very first render cycle with no extra waiting.
    if (!actor?.id || !movie?.id) return
    // cache: 'no-store' — avoid CDN s-maxage/stale-while-revalidate serving an older
    // count/avg than the SSR CrawlShell (same getCommunityStatsForPair query).
    fetch(`/api/ratings/community-stats?actorId=${actor.id}&movieId=${movie.id}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return
        if (typeof data.count === 'number') setCommunityRatingCount(data.count > 0 ? data.count : null)
        if (data.avg10 != null) setCommunityAvg10(data.avg10)
        if (data.dimensions) setCommunityDimensions(data.dimensions)
      })
      .catch(() => {})
  }, [actor?.id, movie?.id])

  useEffect(() => {
    if (!movie?.id && !movie?.slug) return
    const movieIdOrSlug = movie.slug ?? movie.id
    fetch(`/api/movies/${movieIdOrSlug}/cast?excludeActorId=${actor?.id ?? ''}&limit=6`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.cast) setMovieCast(data.cast)
      })
      .catch(() => {})
  }, [movie?.id, movie?.slug, actor?.id])

  // When not logged in, no need to wait for a rating check (only after auth finished resolving).
  useEffect(() => {
    if (authLoading) return
    if (!sessionUserKey) setRatingCheckDone(true)
  }, [sessionUserKey, authLoading])

  // Fetch current user's rating for this performance so we can prefill the form (Edit flow)
  useEffect(() => {
    if (!sessionUserKey || !actor?.id || !movie?.id) return
    setRatingCheckDone(false)
    let cancelled = false
    fetch('/api/ratings/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((ratings: Array<{
        id: string
        actorId: string
        movieId: string
        emotionalRangeDepth: number
        characterBelievability: number
        technicalSkill: number
        screenPresence: number
        chemistryInteraction: number
        comment?: string | null
        isSpoiler?: boolean
      }>) => {
        if (cancelled) return
        const match = Array.isArray(ratings)
          ? ratings.find((r) => r.actorId === actor.id && r.movieId === movie.id)
          : null
        if (match) {
          setUserExistingRating({
            id: match.id,
            emotionalDepth: match.emotionalRangeDepth,
            believability: match.characterBelievability,
            technicalSkill: match.technicalSkill,
            screenPresence: match.screenPresence,
            chemistry: match.chemistryInteraction,
            comment: match.comment?.trim() || "",
            isSpoiler: Boolean(match.isSpoiler),
          })
        } else {
          setUserExistingRating(null)
        }
        setRatingCheckDone(true)
      })
      .catch(() => {
        if (!cancelled) {
          setUserExistingRating(null)
          setRatingCheckDone(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [sessionUserKey, actor?.id, movie?.id])

  const openGuestMomentumSignup = useCallback(
    (payload: {
      emotionalDepth: number
      believability: number
      technicalSkill: number
      screenPresence: number
      chemistry: number
      actorId: string
      movieId: string
      actorName: string
      movieTitle: string
      movieYear: number
      comment?: string
    }) => {
      setPendingRatingData({
        emotionalDepth: payload.emotionalDepth,
        believability: payload.believability,
        technicalSkill: payload.technicalSkill,
        screenPresence: payload.screenPresence,
        chemistry: payload.chemistry,
        actorId: payload.actorId,
        movieId: payload.movieId,
        actorName: payload.actorName,
        movieTitle: payload.movieTitle,
        movieYear: payload.movieYear,
        comment: payload.comment ?? '',
      })
      setShowSignUpModal(true)
    },
    []
  )

  // Wait until NextAuth finishes resolving — otherwise user is briefly null while authenticated,
  // we mount the rating UI, then unmount when session resolves (flash + fragile teardown in prod).
  // Exception: when the server already resolved the pair (initialMovie/initialActor), do not emit
  // a crawler-visible "Loading rating page..." placeholder into the HTML — RatePageCrawlShell
  // below carries the SSR summary. Still wait on auth before showing the form for personalization.
  const hasServerResolvedPair = Boolean(initialMovie && initialActor)
  const formReady = !authLoading && !loading && (!user || ratingCheckDone)

  if (!formReady) {
    // Silent shell when SSR already has the pair — avoids thin "Loading rating page" in raw HTML.
    if (hasServerResolvedPair) {
      return <RatePageLayout>{null}</RatePageLayout>
    }
    return (
      <RatePageLayout>
        <div className="min-h-screen bg-black flex items-center justify-center">
          <BouncingBallsLoader
            size="lg"
            color="#FFD700"
            showText={true}
            text={
              !authLoading && user && !ratingCheckDone
                ? 'Loading your rating...'
                : 'Loading rating page...'
            }
          />
        </div>
      </RatePageLayout>
    )
  }

  if (error || !actor || !movie) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <p className="text-white text-xl mb-4">{error || 'Performance not found'}</p>
          <button
            onClick={() => router.push('/search')}
            className="px-6 py-3 bg-[#FFD700] text-black rounded-md hover:bg-[#FFC700] transition"
          >
            Back to Search
          </button>
        </div>
      </div>
    )
  }

  return (
    <RatePageLayout onBack={ratingSubmitted ? () => router.push('/dashboard') : undefined}>
      {/* Edit Rating label at the very top when editing an existing rating */}
      {userExistingRating && (
        <div className="text-center pt-4 sm:pt-6 pb-1">
          <p className="text-lg sm:text-xl font-semibold text-white/80">
            Edit Rating
          </p>
        </div>
      )}
      <PerformanceSEOContent
        actorName={actor.name}
        movieTitle={movie.title}
        movieYear={movie.year}
        isLoggedIn={!!user}
      />
      {!ratingSubmitted && actor.slug && movie.slug ? (
        <div className="mx-auto w-full max-w-md px-4 pb-4 pt-16 sm:pt-20">
          <ShareSaveCard
            pngUrl={scorecardImagePath({ movie: movie.slug, actor: actor.slug, size: "portrait" })}
            filename={scorecardDownloadName(actor.slug, movie.slug)}
            pageUrl={typeof window !== "undefined" ? window.location.href : `/rate/${movie.slug}/${actor.slug}`}
            title={`${actor.name} in ${movie.title}`}
            text={`Rate ${actor.name}'s performance in ${movie.title} on ActorRating.`}
            analytics={{
              kind: "rating",
              share_url_kind: "rate_slug",
              actor_slug: actor.slug,
              movie_slug: movie.slug,
              surface: "other",
            }}
          />
        </div>
      ) : null}
      <RateFormErrorBoundary>
        <PerformanceRatingClientWrapper
          performance={{
            id: `${actor.id}-${movie.id}`,
            actor: { ...actor, slug: actor.slug ?? undefined },
            movie: {
              ...movie,
              slug: movie.slug ?? undefined,
              director: movie.director ?? undefined,
              posterUrl: movie.posterUrl ?? undefined,
            },
            emotionalRangeDepth: 0,
            characterBelievability: 0,
            technicalSkill: 0,
            screenPresence: 0,
            chemistryInteraction: 0,
            comment: undefined,
            user: { name: '', email: '' },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }}
          onSubmit={handleSubmit}
          submitting={submitting}
          onSuccess={() => setRatingSubmitted(true)}
          initialRating={userExistingRating ? {
            emotionalDepth: userExistingRating.emotionalDepth,
            believability: userExistingRating.believability,
            technicalSkill: userExistingRating.technicalSkill,
            screenPresence: userExistingRating.screenPresence,
            chemistry: userExistingRating.chemistry,
            comment: userExistingRating.comment,
            isSpoiler: userExistingRating.isSpoiler,
          } : undefined}
          communityAvg10={communityAvg10}
          communityRatingCount={communityRatingCount}
          communityDimensions={communityDimensions}
          seededAggregateScore={seededAggregateScore}
          movieCast={movieCast}
          onGuestMomentumSignup={openGuestMomentumSignup}
        />
      </RateFormErrorBoundary>
      {showSignUpModal && pendingRatingData && actor && movie && (
        <SignUpToSaveModal
          isOpen={showSignUpModal}
          onClose={() => {
            setShowSignUpModal(false)
            setPendingRatingData(null)
          }}
          totalScore={Number(((pendingRatingData.emotionalDepth + pendingRatingData.believability + pendingRatingData.technicalSkill + pendingRatingData.screenPresence + pendingRatingData.chemistry) / 5 / 10).toFixed(1))}
          actorName={actor.name}
          movieTitle={movie.title}
          movieYear={movie.year}
          ratingData={pendingRatingData}
          variant="momentum"
          guestRatingsCount={guestCount}
        />
      )}
    </RatePageLayout>
  )
}
