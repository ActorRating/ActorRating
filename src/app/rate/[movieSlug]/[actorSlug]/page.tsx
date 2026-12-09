/**
 * Slug-based rate page: /rate/[movieSlug]/[actorSlug]
 * Invalid combinations → 404. ID-based URLs 301 to canonical slug path when available.
 * Uses Prisma first; on failure falls back to internal HTTP APIs (same-origin).
 */

import { permanentRedirect, notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toIsoDate } from '@/lib/dateUtils'
import { isPublicSeoBlockedMovie } from '@/lib/public-movie-seo-block'
import {
  isFeaturetteMovie,
  isSelfOrArchiveCredit,
  matchesFeaturetteTitle,
} from '@/lib/non-rateable'
import { isMovieComingSoon } from '@/lib/movie-release'
import { getRatePageInternalLinks } from '@/lib/rate-page-internal-links'
import { loadRatePageUniqueContent } from '@/lib/rate-page-unique-content'
import { getCommunityStatsForPair } from '@/lib/ratings/community-stats'
import { syncEditorialCommunityNumbers } from '@/lib/editorial/sync-editorial-community-numbers'
import RatePageInternalLinksSection from '@/components/seo/RatePageInternalLinksSection'
import RatePageUniqueContentSection from '@/components/seo/RatePageUniqueContentSection'
import PerformanceEditorialSection from '@/components/seo/PerformanceEditorialSection'
import RatePageCrawlShell from '@/components/seo/RatePageCrawlShell'
import PlusReserveBanner from '@/components/plus/PlusReserveBanner'
import RatePageClient from './RatePageClient'

function toIsoDateSafe(value: string | Date | undefined): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  return value.toISOString?.() ?? ''
}

/** Resolve movie + actor via internal APIs. Used when Prisma fails. */
async function resolveRatePageDataViaApi(movieSlug: string, actorSlug: string) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
  const [actorRes, movieRes] = await Promise.all([
    fetch(`${baseUrl}/api/actors/${actorSlug}?minimal=true`, {
      next: { revalidate: 86400 },
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
    }),
    fetch(`${baseUrl}/api/movies/${movieSlug}?minimal=true`, {
      next: { revalidate: 86400 },
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
    }),
  ])
  if (!actorRes.ok || !movieRes.ok) return null
  const [actor, movie] = await Promise.all([actorRes.json(), movieRes.json()])
  if (!actor?.id || !movie?.id) return null
  return {
    initialMovie: {
      id: movie.id,
      title: movie.title,
      year: movie.year,
      director: movie.director ?? 'Unknown',
      slug: movie.slug ?? undefined,
      posterUrl: movie.posterUrl ?? undefined,
      createdAt: toIsoDateSafe(movie.createdAt),
      updatedAt: toIsoDateSafe(movie.updatedAt),
    },
    initialActor: {
      id: actor.id,
      name: actor.name,
      imageUrl: actor.imageUrl ?? undefined,
      slug: actor.slug ?? undefined,
      createdAt: toIsoDateSafe(actor.createdAt),
      updatedAt: toIsoDateSafe(actor.updatedAt),
    },
  }
}

async function resolveRatePageData(movieSlug: string, actorSlug: string) {
  const [movieBySlug, actorBySlug] = await Promise.all([
    prisma.movie.findFirst({
      where: { slug: movieSlug },
      select: {
        id: true,
        title: true,
        year: true,
        director: true,
        slug: true,
        posterUrl: true,
        createdAt: true,
        updatedAt: true,
        isFeaturette: true,
        indexingCohort: true,
      },
    }),
    prisma.actor.findFirst({
      where: { slug: actorSlug },
      select: { id: true, name: true, imageUrl: true, slug: true, createdAt: true, updatedAt: true },
    }),
  ])

  const movieRow =
    movieBySlug ??
    (await prisma.movie.findFirst({
      where: { id: movieSlug },
      select: {
        id: true,
        title: true,
        year: true,
        director: true,
        slug: true,
        posterUrl: true,
        createdAt: true,
        updatedAt: true,
        isFeaturette: true,
        indexingCohort: true,
      },
    }))
  const actorRow =
    actorBySlug ??
    (await prisma.actor.findFirst({
      where: { id: actorSlug },
      select: { id: true, name: true, imageUrl: true, slug: true, createdAt: true, updatedAt: true },
    }))

  if (!movieRow || !actorRow || isFeaturetteMovie(movieRow)) {
    if (movieRow && !movieRow.isFeaturette && matchesFeaturetteTitle(movieRow.title)) {
      void prisma.movie
        .update({ where: { id: movieRow.id }, data: { isFeaturette: true } })
        .catch(() => {})
    }
    return null
  }
  if (
    isPublicSeoBlockedMovie(
      movieRow.slug ?? movieRow.id,
      movieRow.title,
      null,
      null,
    )
  ) {
    return null
  }

  // Coming-soon titles stay browsable on hubs but cannot be rated yet.
  if (isMovieComingSoon(movieRow)) {
    return null
  }

  const performance = await prisma.performance.findFirst({
    where: { actorId: actorRow.id, movieId: movieRow.id },
    select: { seededAggregateScore: true, character: true, comment: true },
    orderBy: { createdAt: 'asc' },
  })

  if (isSelfOrArchiveCredit(performance?.character)) {
    return null
  }

  return {
    movieRow,
    actorRow,
    character: performance?.character ?? null,
    seededAggregateScore:
      typeof performance?.seededAggregateScore === 'number'
        ? performance.seededAggregateScore
        : null,
  }
}

export default async function RatePage({
  params,
}: {
  params: Promise<{ movieSlug: string; actorSlug: string }>
}) {
  const { movieSlug, actorSlug } = await params
  if (process.env.NODE_ENV === 'production') {
    console.log('[ISR] Rate page render', `/rate/${movieSlug}/${actorSlug}`)
  }
  if (!movieSlug || !actorSlug) {
    notFound()
  }

  let resolved: Awaited<ReturnType<typeof resolveRatePageData>> | null = null
  try {
    resolved = await resolveRatePageData(movieSlug, actorSlug)
  } catch (err) {
    console.error(
      `Rate page data failed [${movieSlug}/${actorSlug}]:`,
      err instanceof Error ? err.message : String(err),
    )
    const apiResolved = await resolveRatePageDataViaApi(movieSlug, actorSlug)
    if (apiResolved) {
      return (
        <RatePageClient
          initialMovie={apiResolved.initialMovie}
          initialActor={apiResolved.initialActor}
        />
      )
    }
    notFound()
  }

  if (!resolved) {
    notFound()
  }

  const { movieRow, actorRow, seededAggregateScore, character } = resolved

  const canonicalMovieSeg = movieRow.slug ?? movieRow.id
  const canonicalActorSeg = actorRow.slug ?? actorRow.id
  if (movieSlug !== canonicalMovieSeg || actorSlug !== canonicalActorSeg) {
    permanentRedirect(`/rate/${canonicalMovieSeg}/${canonicalActorSeg}`)
  }

  const initialMovie = {
    id: movieRow.id,
    title: movieRow.title,
    year: movieRow.year,
    director: movieRow.director ?? 'Unknown',
    slug: movieRow.slug ?? undefined,
    posterUrl: movieRow.posterUrl ?? undefined,
    createdAt: toIsoDate(movieRow.createdAt),
    updatedAt: toIsoDate(movieRow.updatedAt),
  }
  const initialActor = {
    id: actorRow.id,
    name: actorRow.name,
    imageUrl: actorRow.imageUrl ?? undefined,
    slug: actorRow.slug ?? undefined,
    createdAt: toIsoDate(actorRow.createdAt),
    updatedAt: toIsoDate(actorRow.updatedAt),
  }

  const plainMovie = JSON.parse(JSON.stringify(initialMovie))
  const plainActor = JSON.parse(JSON.stringify(initialActor))

  let internalLinks = null
  let uniqueContent = null as Awaited<ReturnType<typeof loadRatePageUniqueContent>> | null
  let editorial = null as null | {
    overview: string
    scoreAnalysis: string
    communityTake: string
    notableMoments: string
  }
  let communityStats: Awaited<ReturnType<typeof getCommunityStatsForPair>> | null = null
  try {
    // Same signed-in query the client hits via GET /api/ratings/community-stats.
    communityStats = await getCommunityStatsForPair(prisma, actorRow.id, movieRow.id)
  } catch (err) {
    console.error('Rate page community stats failed:', err)
  }
  try {
    uniqueContent = await loadRatePageUniqueContent(prisma, {
      actorId: actorRow.id,
      movieId: movieRow.id,
      actorName: actorRow.name,
      actorSlug: actorRow.slug,
      movieTitle: movieRow.title,
      movieSlug: movieRow.slug,
      movieYear: movieRow.year,
      director: movieRow.director,
      character,
    })
  } catch (err) {
    console.error('Rate page unique content failed:', err)
  }
  try {
    internalLinks = await getRatePageInternalLinks(prisma, {
      actorId: actorRow.id,
      movieId: movieRow.id,
      actorName: actorRow.name,
      actorSlug: actorRow.slug,
      movieTitle: movieRow.title,
      movieSlug: movieRow.slug,
      movieYear: movieRow.year,
      director: movieRow.director,
      genre: null,
    })
  } catch (err) {
    console.error('Rate page internal links failed:', err)
  }

  try {
    const row = await prisma.performanceEditorial.findUnique({
      where: {
        actorId_movieId: { actorId: actorRow.id, movieId: movieRow.id },
      },
      select: {
        status: true,
        overview: true,
        scoreAnalysis: true,
        communityTake: true,
        notableMoments: true,
        wordCount: true,
      },
    })
    if (
      row &&
      (row.status === 'PUBLISHED' || row.status === 'HUMAN_LOCKED') &&
      row.wordCount > 0 &&
      row.overview.trim()
    ) {
      editorial = {
        overview: row.overview,
        scoreAnalysis: row.scoreAnalysis,
        communityTake: row.communityTake,
        notableMoments: row.notableMoments,
      }
    }
  } catch (err) {
    console.error('Rate page editorial load failed:', err)
  }

  const plainCommunityStats = communityStats
    ? (JSON.parse(JSON.stringify(communityStats)) as typeof communityStats)
    : null

  // Editorial templates snapshot avg/count at generation; rewrite to live
  // signed-in stats so raw HTML never contradicts RatePageCrawlShell.
  const editorialForRender = editorial
    ? syncEditorialCommunityNumbers(editorial, plainCommunityStats)
    : null

  return (
    <>
      <RatePageClient
        initialMovie={plainMovie}
        initialActor={plainActor}
        initialSeededAggregateScore={seededAggregateScore}
        initialCommunityStats={plainCommunityStats}
      />
      <PlusReserveBanner />
      <div className="pb-20 sm:pb-28">
        <RatePageCrawlShell
          actorName={actorRow.name}
          actorHref={`/actors/${canonicalActorSeg}`}
          movieTitle={movieRow.title}
          movieHref={`/movies/${canonicalMovieSeg}`}
          movieYear={movieRow.year}
          character={character}
          director={movieRow.director}
          communityStats={plainCommunityStats}
        />
        {uniqueContent ? (
          <RatePageUniqueContentSection
            actorName={actorRow.name}
            content={uniqueContent}
          />
        ) : null}
        {editorialForRender ? (
          <PerformanceEditorialSection
            actorName={actorRow.name}
            movieTitle={movieRow.title}
            overview={editorialForRender.overview}
            scoreAnalysis={editorialForRender.scoreAnalysis}
            communityTake={editorialForRender.communityTake}
            notableMoments={editorialForRender.notableMoments}
          />
        ) : null}
        {internalLinks ? <RatePageInternalLinksSection links={internalLinks} /> : null}
      </div>
    </>
  )
}
