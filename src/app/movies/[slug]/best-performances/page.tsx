/**
 * Best-performances hub: /movies/[slug]/best-performances
 * Prisma SSR — visuals aligned with landing hero washes + movie-page cards.
 */

import type { CSSProperties } from "react"
import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { HomeLayout } from "@/components/layout"
import { FixedFillImage } from "@/components/media/FixedFillImage"
import { OdysseyHubTracker } from "@/components/analytics/OdysseyHubTracker"
import { OdysseyForestStill } from "@/components/hero/OdysseyForestStill"
import { isHubEnabled } from "@/lib/movie-best-performances/hub-allowlist"
import { buildHubAnswerFirst } from "@/lib/movie-best-performances/hub-answer-first"
import { loadMovieBestPerformancesHub } from "@/lib/movie-best-performances/load-hub"
import { RANKING_PLAIN_SENTENCE } from "@/lib/movie-best-performances/ranking"
import { prisma } from "@/lib/prisma"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import { siteOgImageMeta } from "@/lib/seo/og-site-url"
import { TWITTER_CREATOR } from "@/lib/seo/social"
import { upgradeActorImageRes } from "@/lib/tmdb"
import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
  formatCommunityCriterionList,
} from "@/lib/ratings/community-stats"

export const revalidate = 60

/** Empty params → on-demand ISR (same pattern as /movies/[slug] and /actors/[id]). */
export function generateStaticParams() {
  return []
}

const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") || "https://actorrating.com"

const GOLD_CTA =
  "linear-gradient(135deg, #FFE55C 0%, #FFD700 40%, #FFA500 85%, #FF8C00 100%)"

const DISPLAY: CSSProperties = {
  fontFamily:
    'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif',
}

/** Same five labels as the rate UI, in storage order. */
const HUB_CRITERIA_LABELS = COMMUNITY_STAT_FIELDS.map(
  (field) => COMMUNITY_CRITERION_LABELS[field],
)

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  // Non-hub: return metadata with no canonical (do not call notFound() here —
  // that can still surface a parent/sibling canonical). The page body 404s.
  if (!(await isHubEnabled(prisma, slug))) {
    return {
      title: "Not Found",
      robots: { index: false, follow: false },
    }
  }

  const movie = await prisma.movie.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    select: { title: true, year: true, slug: true, posterUrl: true, isFeaturette: true },
  })
  if (!movie || movie.isFeaturette) {
    return { title: "Not Found", robots: { index: false, follow: false } }
  }

  const yearPart = movie.year ? ` (${movie.year})` : ""
  const title = `Who Gave the Best Performance in ${movie.title}${yearPart}?`
  const description = `Community rankings for every lead and supporting role in ${movie.title}${yearPart}. See scores and rate each performance on ActorRating.`
  const pathSlug = movie.slug ?? slug
  const canonical = `${BASE_URL}/movies/${pathSlug}/best-performances`
  const ogImage = siteOgImageMeta(
    "hub",
    { slug: pathSlug },
    `Best performances in ${movie.title}${yearPart}`,
  )

  return {
    title,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image", creator: TWITTER_CREATOR,
      title,
      description,
      images: [ogImage.url],
    },
  }
}

function scoreLabel(avg10: number | null, count: number): string {
  // Ranked hub rows should already be filtered to n≥3; keep the gate defensive.
  if (count < 3 || avg10 == null) return "Be the first to rate"
  return avg10.toFixed(1)
}

function upgradePosterThumb(url?: string | null): string | null {
  if (!url) return null
  return url
    .replace(/\/t\/p\/w\d+\//, "/t/p/w500/")
    .replace(/\/t\/p\/original\//, "/t/p/w500/")
}

export default async function BestPerformancesHubPage({ params }: Props) {
  const { slug } = await params
  if (!(await isHubEnabled(prisma, slug))) notFound()

  const hub = await loadMovieBestPerformancesHub(prisma, slug)
  if (!hub) notFound()

  const movieSlug = hub.movie.slug ?? slug
  const filmPath = `/movies/${movieSlug}`
  const hubPath = `${filmPath}/best-performances`
  const yearPart = hub.movie.year ? ` (${hub.movie.year})` : ""

  const crumbs = breadcrumbJsonLd(BASE_URL, [
    { name: "Home", path: "/" },
    { name: hub.movie.title, path: filmPath },
    { name: "Best performances", path: hubPath },
  ])

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Best performances in ${hub.movie.title}${yearPart}`,
    description: `Community ranking of lead and supporting performances in ${hub.movie.title}.`,
    url: `${BASE_URL}${hubPath}`,
    numberOfItems: hub.rankedLeadsAndSupporting.length,
    itemListElement: hub.rankedLeadsAndSupporting.map((row, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: row.character
        ? `${row.actorName} as ${row.character}`
        : `${row.actorName} in ${hub.movie.title}`,
      url: `${BASE_URL}/rate/${movieSlug}/${row.actorSlug ?? row.actorId}`,
    })),
  }

  const ratingWord = hub.totalSignedInRatings === 1 ? "rating" : "ratings"
  const isOdysseyForest = movieSlug === "the-odyssey-2026"
  const heroStill = isOdysseyForest
    ? null
    : upgradePosterThumb(hub.movie.posterUrl)
  const posterThumb = upgradePosterThumb(hub.movie.posterUrl)
  const showHeroStill = isOdysseyForest || Boolean(heroStill)
  const dataLoadedAt = new Date()
  const answerFirst = buildHubAnswerFirst({
    movieTitle: hub.movie.title,
    year: hub.movie.year,
    totalSignedInRatings: hub.totalSignedInRatings,
    top: hub.rankedLeadsAndSupporting[0] ?? null,
    asOf: dataLoadedAt,
  })

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
      />
      <OdysseyHubTracker movieSlug={movieSlug} movieTitle={hub.movie.title} />
      <HomeLayout>
        {/*
          HomeLayout main has pt-16/20. On <lg the nav is in-flow, so cancel that
          padding. On lg+ the nav is absolute/transparent — keep the padding so
          the forest still starts below the navbar (not under it).
        */}
        <div className="min-h-screen bg-black text-white -mt-16 sm:-mt-20 lg:mt-0">
          {/* ── Mobile / tablet: still on top (landing stacked pattern) ── */}
          <section className="lg:hidden bg-black">
            {showHeroStill ? (
              <div className="hero-still-stage--stacked relative w-full aspect-[16/10] max-h-[48svh] overflow-hidden">
                {isOdysseyForest ? (
                  <OdysseyForestStill />
                ) : heroStill ? (
                  <Image
                    src={heroStill}
                    alt=""
                    fill
                    priority
                    quality={90}
                    className="object-cover object-center"
                    sizes="100vw"
                  />
                ) : null}
                <div
                  className="hero-backdrop-wash hero-backdrop-wash--stacked absolute inset-0 pointer-events-none"
                  aria-hidden
                />
              </div>
            ) : null}

            <div
              className="px-4 sm:px-6 pt-6 pb-10"
              style={{
                paddingTop: showHeroStill
                  ? undefined
                  : "max(5.5rem, calc(5rem + env(safe-area-inset-top, 0px)))",
              }}
            >
              <Link
                href={filmPath}
                className="mb-6 inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/10 text-zinc-400 transition-colors hover:border-white/20 hover:text-white"
                aria-label={`Back to ${hub.movie.title}`}
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>

              <div className="flex gap-5">
                {posterThumb ? (
                  <div className="relative aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-md ring-1 ring-white/[0.08] sm:w-24">
                    <FixedFillImage
                      src={posterThumb}
                      alt=""
                      width={96}
                      height={144}
                      priority
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div className="min-w-0 flex-1">
                  <p
                    className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em]"
                    style={{ color: "#FFD700" }}
                  >
                    Community ranking
                  </p>
                  <h1
                    className="text-[1.85rem] font-bold leading-[1.15] tracking-tight text-white sm:text-4xl"
                    style={DISPLAY}
                  >
                    Who gave the best performance in {hub.movie.title}
                    {yearPart}?
                  </h1>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-zinc-300 sm:text-base">
                {answerFirst.summary}
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                As of {answerFirst.asOfLabel}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Ranked by ActorRating community scores from signed-in raters —{" "}
                <span className="font-semibold text-zinc-200">
                  {hub.totalSignedInRatings} {ratingWord}
                </span>{" "}
                so far.{" "}
                <Link
                  href={filmPath}
                  className="text-[#FFD700] underline-offset-2 hover:underline"
                >
                  Film page
                </Link>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-zinc-500">
                {RANKING_PLAIN_SENTENCE}
              </p>
              <p className="mt-4 text-xs text-zinc-600">{answerFirst.sourceLine}</p>
            </div>
          </section>

          {/*
            Desktop: full remaining viewport below the in-flow nav pad so the
            short overlay (items-end) sits on the fold — not mid-screen.
            Long answer-first / methodology copy stays below this box.
          */}
          <section className="relative hidden lg:block bg-black overflow-hidden">
            <div className="relative h-[calc(100svh-5rem)] w-full min-h-[420px]">
              {showHeroStill ? (
                <div className="hero-still-stage absolute inset-0" aria-hidden>
                  {isOdysseyForest ? (
                    <OdysseyForestStill imgClassName="hero-still object-cover object-center" />
                  ) : heroStill ? (
                    <Image
                      src={heroStill}
                      alt=""
                      fill
                      priority
                      quality={90}
                      className="hero-still object-cover object-center"
                      sizes="100vw"
                    />
                  ) : null}
                  <div className="hero-backdrop-wash hero-backdrop-wash--cinematic absolute inset-0 pointer-events-none" />
                  <div className="hero-wide-fade pointer-events-none absolute inset-0" />
                </div>
              ) : (
                <div className="absolute inset-0 bg-black" />
              )}

              <Link
                href={filmPath}
                className="absolute left-6 top-6 z-20 inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/10 text-zinc-400 transition-colors hover:border-white/20 hover:text-white lg:left-8"
                aria-label={`Back to ${hub.movie.title}`}
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>

              <div className="relative z-10 mx-auto flex h-full max-w-7xl items-end px-6 pb-10 lg:px-8">
                <div className="flex max-w-4xl items-end gap-8">
                  {posterThumb ? (
                    <div className="relative aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-md ring-1 ring-white/[0.08] shadow-2xl shadow-black/70 xl:w-36">
                      <FixedFillImage
                        src={posterThumb}
                        alt=""
                        width={144}
                        height={216}
                        priority
                        className="object-cover"
                      />
                    </div>
                  ) : null}
                  <div className="min-w-0 flex-1 pb-1">
                    <p
                      className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em]"
                      style={{ color: "#FFD700" }}
                    >
                      Community ranking
                    </p>
                    <p
                      className="text-4xl font-bold leading-[1.12] tracking-tight text-white xl:text-5xl"
                      style={DISPLAY}
                    >
                      Who gave the best performance in {hub.movie.title}
                      {yearPart}?
                    </p>
                    <p className="mt-4 text-base text-zinc-300">
                      <span className="font-semibold text-white">
                        {hub.totalSignedInRatings} {ratingWord}
                      </span>
                      {" · "}
                      <Link
                        href={filmPath}
                        className="text-[#FFD700] underline-offset-2 hover:underline"
                      >
                        Film page
                      </Link>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mx-auto max-w-7xl px-6 pb-2 pt-8 lg:px-8">
              <p className="max-w-2xl text-lg leading-relaxed text-zinc-200">
                {answerFirst.summary}
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                As of {answerFirst.asOfLabel}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
                {RANKING_PLAIN_SENTENCE}
              </p>
              <p className="mt-3 max-w-2xl text-xs text-zinc-500">
                {answerFirst.sourceLine}
              </p>
            </div>
          </section>

          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
            {movieSlug === "the-odyssey-2026" ? (
              <section
                className="mb-10 sm:mb-12 max-w-3xl space-y-4 text-sm leading-relaxed text-zinc-300 sm:text-base"
                aria-labelledby="hub-intro-heading"
              >
                <h2
                  id="hub-intro-heading"
                  className="sr-only"
                >
                  About this ranking
                </h2>
                <p>
                  This page ranks the acting in Christopher Nolan&apos;s{" "}
                  <em>The Odyssey</em> (2026). It is not a review of the film. Each
                  role is scored by signed-in ActorRating members on five craft
                  criteria: {formatCommunityCriterionList()}. A member&apos;s rating is the mean
                  of their five scores, and a role&apos;s community score is the mean
                  of its signed-in ratings, on a 0–10 scale. Guest ratings are stored
                  but not counted.
                </p>
                <p>
                  As of 8 December 2026, the film has{" "}
                  <strong className="font-semibold text-zinc-100">
                    35 signed-in ratings across 11 roles
                  </strong>
                  . The board ranks the six roles with at least 3 ratings each, and
                  those six hold 26 of the 35. Matt Damon&apos;s Odysseus has the
                  most, with 6 ratings and an average of 7.8/10. The other nine
                  ratings are on five roles (four with 2 ratings, one with 1) that
                  join the board when they reach 3.
                </p>
                <p>
                  That is a small sample. One new rating can still move a role&apos;s
                  average by several tenths of a point and change the order. To stop
                  one enthusiastic rating from taking first place, the ranking pulls
                  each role&apos;s score toward the average of the ranked roles (6.95
                  today) until more ratings arrive. The number shown next to each
                  role is always the plain signed-in average. The full formula is on
                  the{" "}
                  <Link href="/methodology" className="text-[#FFD700] hover:underline">
                    methodology page
                  </Link>
                  .
                </p>
                <p>
                  If you&apos;ve seen the film, rating a role with only 1 or 2 ratings
                  does the most to change this board, because it can bring that role
                  onto it.
                </p>
              </section>
            ) : null}

            <section className="mb-10 sm:mb-12" aria-labelledby="hub-faq-heading">
              <h2
                id="hub-faq-heading"
                className="text-xl font-bold tracking-tight text-white sm:text-2xl"
              >
                FAQ
              </h2>
              <dl className="mt-4 max-w-3xl space-y-4 text-sm text-zinc-400">
                <div>
                  <dt className="font-semibold text-zinc-200">How do scores work?</dt>
                  <dd className="mt-1">
                    Each signed-in rating averages five craft criteria; the community
                    score is the mean of those ratings on a 0–10 scale. See{" "}
                    <Link href="/methodology" className="text-[#FFD700] hover:underline">
                      /methodology
                    </Link>
                    .
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-zinc-200">Who can rate?</dt>
                  <dd className="mt-1">
                    Anyone can rate; public community averages use signed-in ratings only.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-zinc-200">
                    How does ranking handle few ratings?
                  </dt>
                  <dd className="mt-1">{RANKING_PLAIN_SENTENCE}</dd>
                </div>
              </dl>
            </section>
            <section className="mb-12 sm:mb-14" aria-labelledby="criteria-heading">
              <h2
                id="criteria-heading"
                className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
                style={DISPLAY}
              >
                What you rate
              </h2>
              <p className="mt-2 max-w-xl text-sm text-zinc-500">
                Same five craft dimensions as the rate page.
              </p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {HUB_CRITERIA_LABELS.map((label) => (
                  <li
                    key={label}
                    className="rounded-md border border-white/10 bg-[#141414] px-3 py-1.5 text-xs font-medium text-zinc-300 sm:text-sm"
                  >
                    {label}
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="ranked-heading">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
                <h2
                  id="ranked-heading"
                  className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
                  style={DISPLAY}
                >
                  Lead &amp; supporting
                </h2>
                <span className="text-xs uppercase tracking-[0.18em] text-zinc-600">
                  {hub.rankedLeadsAndSupporting.length} roles
                </span>
              </div>

              <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 xl:grid-cols-3 md:gap-5">
                {hub.rankedLeadsAndSupporting.map((row, index) => {
                  const rateHref = `/rate/${movieSlug}/${row.actorSlug ?? row.actorId}`
                  const actorHref = `/actors/${row.actorSlug ?? row.actorId}`
                  const face =
                    upgradeActorImageRes(row.actorImageUrl) ?? row.actorImageUrl
                  const hasScore = row.count >= 3 && row.avg10 != null
                  const label = scoreLabel(row.avg10, row.count)
                  const isTop = index === 0 && hasScore

                  return (
                    <li key={row.performanceId} className="flex">
                      <article
                        className={`relative flex h-full w-full flex-col overflow-hidden rounded-md border bg-[#141414] transition-colors ${
                          isTop
                            ? "border-[#FFD700]/35"
                            : "border-white/[0.08] hover:border-white/20"
                        }`}
                      >
                        <div className="flex flex-1 flex-col p-5 sm:p-6">
                          <div className="mb-4 flex items-start justify-between gap-3">
                            <span
                              className="text-2xl font-semibold tabular-nums text-[#FFD700]"
                              style={DISPLAY}
                            >
                              #{index + 1}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">
                              {row.tier}
                            </span>
                          </div>

                          <div className="mb-5 flex justify-center">
                            <div className="relative aspect-[2/3] w-28 overflow-hidden rounded-md bg-zinc-900 ring-1 ring-white/10 sm:w-32">
                              {face ? (
                                <FixedFillImage
                                  src={face}
                                  alt=""
                                  width={128}
                                  height={192}
                                  className="object-cover object-top"
                                />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center text-xs text-zinc-600">
                                  —
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="mb-4 text-center">
                            {hasScore ? (
                              <>
                                <div className="flex items-baseline justify-center gap-1">
                                  <span
                                    className="text-3xl font-bold tabular-nums text-[#FFD700]"
                                    style={DISPLAY}
                                  >
                                    {label}
                                  </span>
                                  <span className="text-sm text-zinc-500">/10</span>
                                </div>
                                <p className="mt-1 text-xs text-zinc-500">
                                  {row.count} {row.count === 1 ? "rating" : "ratings"}
                                </p>
                              </>
                            ) : (
                              <p className="text-sm font-medium text-[#FFD700]/80">
                                Be the first to rate
                              </p>
                            )}
                          </div>

                          <div className="mb-2 text-center">
                            <Link
                              href={actorHref}
                              className="inline-flex items-center gap-1.5 text-lg font-semibold tracking-wide text-white underline decoration-dotted decoration-2 underline-offset-2 transition-colors hover:decoration-solid hover:text-[#FFD700]"
                            >
                              <span>{row.actorName}</span>
                              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                            </Link>
                          </div>
                          {row.character ? (
                            <p className="mb-5 text-center text-base italic font-light text-[#e4e4e7] sm:text-lg">
                              as {row.character}
                            </p>
                          ) : (
                            <div className="mb-5" />
                          )}

                          <div className="mt-auto pt-2">
                            <a
                              href={rateHref}
                              data-hub-rate-performance-id={row.performanceId}
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-bold text-black transition-transform duration-200 hover:scale-[1.02]"
                              style={{ background: GOLD_CTA }}
                            >
                              Rate this performance
                              <ArrowRight className="h-4 w-4" aria-hidden />
                            </a>
                          </div>
                        </div>
                      </article>
                    </li>
                  )
                })}
              </ol>
            </section>

            {movieSlug === "the-odyssey-2026" ? (
              <section
                className="mt-14 sm:mt-16 max-w-3xl"
                aria-labelledby="what-scores-say-heading"
              >
                <h2
                  id="what-scores-say-heading"
                  className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
                  style={DISPLAY}
                >
                  What the scores say
                </h2>
                <p className="mt-3 text-sm text-zinc-500">
                  As of 8 December 2026 (signed-in ratings only):
                </p>
                <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-relaxed text-zinc-300 sm:text-base">
                  <li>
                    <strong className="font-semibold text-zinc-100">Most rated:</strong>{" "}
                    Matt Damon as Odysseus, 7.8/10 from 6 ratings. Anne Hathaway as
                    Penelope is next at 7.7/10 from 5.
                  </li>
                  <li>
                    <strong className="font-semibold text-zinc-100">Close at the top:</strong>{" "}
                    Damon (7.8), Hathaway (7.7) and Robert Pattinson as Antinous (7.7,
                    from 4) are 0.1 apart, so the top three could change with a single
                    rating.
                  </li>
                  <li>
                    <strong className="font-semibold text-zinc-100">
                      Same average, different place:
                    </strong>{" "}
                    Hathaway and Pattinson both average 7.7. Hathaway ranks higher
                    because her average rests on 5 ratings against his 4, so the pull
                    toward the board average holds it back less.
                  </li>
                  <li>
                    <strong className="font-semibold text-zinc-100">
                      Range among the six ranked roles:
                    </strong>{" "}
                    from 7.8 (Damon) down to 5.7/10 (Zendaya as Athena, from 4). Tom
                    Holland&apos;s Telemachus is at 6.7 from 4, and Charlize Theron&apos;s
                    Calypso is at 6.1 from 3.
                  </li>
                  <li>
                    <strong className="font-semibold text-zinc-100">
                      Where raters split on Hathaway:
                    </strong>{" "}
                    her highest criterion is Screen Presence (8.1) and her lowest is
                    Chemistry &amp; Interaction (7.3), from 5 ratings.
                  </li>
                  <li>
                    <strong className="font-semibold text-zinc-100">Not ranked yet:</strong>{" "}
                    Benny Safdie (6.2), Jon Bernthal (6.1), John Leguizamo (5.3) and
                    Lupita Nyong&apos;o (4.5) each have 2 ratings. Samantha Morton&apos;s
                    8.9 comes from a single rating.
                  </li>
                </ul>
                <p className="mt-4 text-xs text-zinc-500">
                  As of 8 December 2026. Source: ActorRating signed-in community
                  ratings. Method:{" "}
                  <Link href="/methodology" className="text-[#FFD700] hover:underline">
                    /methodology
                  </Link>
                  .
                </p>
                <p className="mt-6 text-sm text-zinc-400">
                  Related lists:{" "}
                  <Link
                    href="/lists/the-odyssey-supporting-cast-rated"
                    className="text-[#FFD700] hover:underline"
                  >
                    The Odyssey supporting cast, rated
                  </Link>
                  {" · "}
                  <Link
                    href="/lists/how-to-rate-an-acting-performance"
                    className="text-[#FFD700] hover:underline"
                  >
                    How to rate an acting performance
                  </Link>
                  {" · "}
                  <Link
                    href="/lists/matt-damon-performances-ranked"
                    className="text-[#FFD700] hover:underline"
                  >
                    Matt Damon performances ranked
                  </Link>
                  {" · "}
                  <Link href="/lists" className="text-[#FFD700] hover:underline">
                    All lists
                  </Link>
                </p>
              </section>
            ) : null}

            {hub.fullCastMinors.length > 0 ? (
              <section className="mt-14 sm:mt-16" aria-labelledby="full-cast-heading">
                <h2
                  id="full-cast-heading"
                  className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
                  style={DISPLAY}
                >
                  Full cast
                </h2>
                <p className="mt-2 max-w-xl text-sm text-zinc-500">
                  Additional credits — every role is rateable.
                </p>

                <ul className="mt-6 divide-y divide-white/[0.06] overflow-hidden rounded-md border border-white/[0.08] bg-[#141414]">
                  {hub.fullCastMinors.map((row) => {
                    const rateHref = `/rate/${movieSlug}/${row.actorSlug ?? row.actorId}`
                    const actorHref = `/actors/${row.actorSlug ?? row.actorId}`
                    const face =
                      upgradeActorImageRes(row.actorImageUrl) ?? row.actorImageUrl
                    const hasScore = row.count >= 3 && row.avg10 != null

                    return (
                      <li
                        key={row.performanceId}
                        className="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4"
                      >
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-md bg-zinc-900 ring-1 ring-white/10 sm:h-12 sm:w-12">
                          {face ? (
                            <FixedFillImage
                              src={face}
                              alt=""
                              width={48}
                              height={48}
                              className="object-cover object-top"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={actorHref}
                            className="font-medium text-zinc-100 underline-offset-2 hover:text-[#FFD700] hover:underline"
                          >
                            {row.actorName}
                          </Link>
                          {row.character ? (
                            <p className="truncate text-xs italic text-zinc-500">
                              as {row.character}
                            </p>
                          ) : null}
                          {hasScore ? (
                            <p className="mt-0.5 text-xs tabular-nums text-zinc-500">
                              <span className="text-[#FFD700]">
                                {row.avg10!.toFixed(1)}/10
                              </span>
                              {" · "}
                              {row.count} {row.count === 1 ? "rating" : "ratings"}
                            </p>
                          ) : null}
                        </div>
                        <a
                          href={rateHref}
                          data-hub-rate-performance-id={row.performanceId}
                          className="inline-flex min-h-[40px] shrink-0 items-center rounded-md px-3 py-2 text-xs font-bold text-black sm:text-sm"
                          style={{ background: GOLD_CTA }}
                        >
                          Rate
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ) : null}

            <p className="mt-12 text-center text-sm text-zinc-600">
              <Link
                href={filmPath}
                className="text-zinc-400 transition-colors hover:text-[#FFD700]"
              >
                ← Back to {hub.movie.title}
              </Link>
            </p>
          </div>
        </div>
      </HomeLayout>
    </>
  )
}
