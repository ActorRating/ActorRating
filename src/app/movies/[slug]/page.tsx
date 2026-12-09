/**
 * Movie page: /movies/[slug]
 * Prefetch movie data on the server for faster first paint.
 */

export const revalidate = 60

import { TWITTER_CREATOR } from "@/lib/seo/social"
import type { Metadata } from "next"
import { notFound, unstable_rethrow } from "next/navigation"
import { withIsoDates } from "@/lib/dateUtils"
import { prisma } from "@/lib/prisma"
import { isFeaturetteMovie, matchesFeaturetteTitle } from "@/lib/non-rateable"
import { isHubEnabled } from "@/lib/movie-best-performances/hub-allowlist"
import { isPublicSeoBlockedMovie } from "@/lib/public-movie-seo-block"
import { isMovieCatalogIndexable } from "@/lib/entity-seo"
import MoviePageClient from "./MoviePageClient"
import MovieHubCrawlLink from "@/components/seo/MovieHubCrawlLink"
import MovieAwardsCrawlLink from "@/components/seo/MovieAwardsCrawlLink"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import { buildMovieJsonLd } from "@/lib/seo/movie-jsonld"

/** Film slugs that appear on 2027 Globes/CCA acting nominee lists. */
const AWARDS_SEASON_MOVIE_SLUGS = new Set([
  "the-odyssey-2026",
  "project-hail-mary-2026",
  "obsession-2026",
  "the-debut-2026",
  "wild-horse-nine-2026",
  "the-invite-2026",
  "digger-2026",
  "disclosure-day-2026",
  "the-drama-2026",
])

/** See actors/[id]/page.tsx: enables on-demand ISR so `revalidate` actually applies. */
export function generateStaticParams() {
  return []
}

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  try {
    const movie = await prisma.movie.findFirst({
      where: { OR: [{ slug }, { id: slug }] },
      select: {
        id: true,
        title: true,
        year: true,
        slug: true,
        genre: true,
        overview: true,
        isFeaturette: true,
        posterUrl: true,
      },
    })

    if (!movie?.title) {
      return {
        title: "Movie Not Found",
        description: "The requested movie could not be found.",
        robots: { index: false, follow: false },
      }
    }

    if (isFeaturetteMovie(movie)) {
      if (!movie.isFeaturette && matchesFeaturetteTitle(movie.title)) {
        void prisma.movie
          .update({ where: { id: movie.id }, data: { isFeaturette: true } })
          .catch(() => {})
      }
      notFound()
    }

    if (
      isPublicSeoBlockedMovie(
        movie.slug ?? null,
        movie.title,
        movie.genre ?? null,
        movie.overview ?? null,
      )
    ) {
      notFound()
    }

    // Match sitemap: ≥1 rating OR ≥5 performances.
    const isIndexable = await isMovieCatalogIndexable(prisma, movie.id)
    const robots = isIndexable
      ? undefined
      : { index: false as const, follow: true as const }

    const yearPart = movie.year ? ` (${movie.year})` : ""
    // Only claim "Best Performances" when a hub is actually enabled for this film.
    const hubEnabled = await isHubEnabled(prisma, movie.slug ?? slug)
    const title = hubEnabled
      ? `Best Performances in ${movie.title}${yearPart}`
      : `${movie.title}${yearPart} cast performances`
    const description = hubEnabled
      ? `Vote on the best acting performance in ${movie.title}${yearPart}. See community scores and rate each actor yourself.`
      : `Cast performances in ${movie.title}${yearPart}. See community scores and rate each actor on ActorRating.`

    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
      "https://actorrating.com"
    const canonical = `${baseUrl}/movies/${movie.slug ?? movie.id}`
    const ogImage = movie.posterUrl || undefined

    return {
      title,
      description,
      robots,
      alternates: { canonical },
      openGraph: {
        title,
        description,
        type: "website",
        url: canonical,
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
      twitter: {
        card: "summary_large_image",
        creator: TWITTER_CREATOR,
        title,
        description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
    }
  } catch (err) {
    console.error("Movie page generateMetadata failed:", err)
    return {
      description: "Rate acting performances.",
    }
  }
}

export default async function MoviePage({ params }: Props) {
  const { slug } = await params

  const movieMeta = await prisma.movie.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    select: { id: true, title: true, slug: true, isFeaturette: true },
  })
  if (movieMeta && isFeaturetteMovie(movieMeta)) {
    if (!movieMeta.isFeaturette && matchesFeaturetteTitle(movieMeta.title)) {
      void prisma.movie
        .update({ where: { id: movieMeta.id }, data: { isFeaturette: true } })
        .catch(() => {})
    }
    notFound()
  }

  const isUUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slug,
    )
  // Hub link is SSR-only for path slugs (not UUID alias URLs), gated by DB/override.
  const hubCrawlLink =
    !isUUID && (await isHubEnabled(prisma, slug)) ? (
      <MovieHubCrawlLink slug={slug} />
    ) : null
  const awardsFilmSlug = movieMeta?.slug ?? slug
  const awardsCrawlLink =
    !isUUID && AWARDS_SEASON_MOVIE_SLUGS.has(awardsFilmSlug) ? (
      <MovieAwardsCrawlLink filmTitle={movieMeta?.title ?? awardsFilmSlug} />
    ) : null
  if (isUUID) return <MoviePageClient />
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
  try {
    const res = await fetch(`${baseUrl}/api/movies/${slug}`, {
      next: { revalidate: 21600 },
      headers: { "Content-Type": "application/json" },
    })
    if (res.status === 410) notFound()
    if (!res.ok) {
      return (
        <>
          {hubCrawlLink}
          {awardsCrawlLink}
          <MoviePageClient />
        </>
      )
    }
    const data = await res.json()
    const jsonLd = buildMovieJsonLd(data, baseUrl)
    const crumbs = breadcrumbJsonLd(baseUrl, [
      { name: "Home", path: "/" },
      { name: data.title, path: `/movies/${data.slug || data.id}` },
    ])
    const initialMovie = withIsoDates(data)
    const initialPerformances = Array.isArray(data.performances)
      ? data.performances.map((p: Record<string, unknown>) => withIsoDates(p))
      : []
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }}
        />
        {hubCrawlLink}
        {awardsCrawlLink}
        <MoviePageClient
          initialMovie={initialMovie}
          initialPerformances={initialPerformances}
        />
      </>
    )
  } catch (err) {
    // notFound() above throws a control-flow error; swallowing it here turned every
    // unknown/removed movie into a 200 "soft 404" (client-rendered shell).
    unstable_rethrow(err)
    return (
      <>
        {hubCrawlLink}
        {awardsCrawlLink}
        <MoviePageClient />
      </>
    )
  }
}
