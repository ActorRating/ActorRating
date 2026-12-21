import type { Metadata } from "next"
import Link from "next/link"
import { FixedFillImage } from "@/components/media/FixedFillImage"
import { FaArrowRight } from "react-icons/fa"
import { LandingLayout } from "@/components/layout"
import {
  PERFORMANCE_OF_THE_WEEK_PATH,
  PERFORMANCE_OF_THE_WEEK_TITLE,
} from "@/lib/performance-of-the-week/constants"
import { resolvePerformanceOfTheWeek } from "@/lib/performance-of-the-week/resolve"
import type { PerformanceOfTheWeekPayload } from "@/lib/performance-of-the-week/types"
import { resolveCharacterDisplay } from "@/lib/character"
import { getActorUrl, getMovieUrl } from "@/lib/slugHelper"
import { upgradeActorImageRes } from "@/lib/tmdb"
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_URL,
  SITE_URL,
  TWITTER_CREATOR,
  pageSocial,
} from "@/lib/seo/social"

export const revalidate = 300

const GOLD = "#FFD700"
const DISPLAY: React.CSSProperties = {
  fontFamily: 'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif',
}

function buildDescription(p: PerformanceOfTheWeekPayload): string {
  const character = resolveCharacterDisplay({ character: p.character })
  const roleBit =
    character !== "Unknown" ? ` as ${character}` : ` in ${p.movieTitle}`
  const scoreBit =
    p.avgScore10 != null && p.ratingCount > 0
      ? ` Community score ${p.avgScore10}/10 from ${p.ratingCount} rating${p.ratingCount === 1 ? "" : "s"}.`
      : " Rate this performance and see how it stacks up."
  return `${p.actorName}${roleBit} (${p.movieTitle}, ${p.movieYear}) is this week's featured performance on ActorRating.${scoreBit}`
}

export async function generateMetadata(): Promise<Metadata> {
  let payload: PerformanceOfTheWeekPayload | null = null
  try {
    payload = await resolvePerformanceOfTheWeek()
  } catch {
    payload = null
  }

  const title = payload
    ? `${PERFORMANCE_OF_THE_WEEK_TITLE}: ${payload.actorName} in ${payload.movieTitle}`
    : PERFORMANCE_OF_THE_WEEK_TITLE
  const description = payload
    ? buildDescription(payload)
    : "Each week ActorRating highlights one acting performance to rate — Mon–Sun, Europe/Istanbul."
  const url = `${SITE_URL}${PERFORMANCE_OF_THE_WEEK_PATH}`
  const poster =
    payload?.moviePosterUrl?.replace(/\/t\/p\/w\d+\//, "/t/p/w780/") ?? null

  const social = pageSocial({ title, description, url })
  if (poster && social.openGraph) {
    social.openGraph = {
      ...social.openGraph,
      images: [{ url: poster, width: 780, height: 1170, alt: title }],
    }
  }
  if (poster && social.twitter) {
    social.twitter = {
      ...social.twitter,
      images: [poster],
    }
  }

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: social.openGraph ?? {
      title,
      description,
      url,
      siteName: "ActorRating",
      images: [DEFAULT_OG_IMAGE],
      locale: "en_US",
      type: "website",
    },
    twitter: social.twitter ?? {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE_URL],
      creator: TWITTER_CREATOR,
    },
  }
}

function upgradePoster(url: string | null | undefined): string | null {
  if (!url) return null
  return (
    url.replace(/\/t\/p\/w\d+\//, "/t/p/w780/") ||
    url
  )
}

export default async function PerformanceOfTheWeekPage() {
  let payload: PerformanceOfTheWeekPayload
  try {
    payload = await resolvePerformanceOfTheWeek()
  } catch {
    payload = await resolvePerformanceOfTheWeek(new Date(0))
  }

  const character = resolveCharacterDisplay({ character: payload.character })
  const poster = upgradePoster(payload.moviePosterUrl)
  const actorImage = upgradeActorImageRes(payload.actorImageUrl) ?? null
  const actorHref =
    payload.actorSlug || payload.actorId
      ? getActorUrl({
          id: payload.actorId,
          name: payload.actorName,
          slug: payload.actorSlug,
        })
      : null
  const movieHref =
    payload.movieSlug || payload.movieId
      ? getMovieUrl({
          id: payload.movieId,
          title: payload.movieTitle,
          year: payload.movieYear,
          slug: payload.movieSlug,
        })
      : null

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: PERFORMANCE_OF_THE_WEEK_TITLE,
    description: buildDescription(payload),
    url: `${SITE_URL}${PERFORMANCE_OF_THE_WEEK_PATH}`,
    about: {
      "@type": "PerformanceRole",
      characterName: character !== "Unknown" ? character : undefined,
      actor: {
        "@type": "Person",
        name: payload.actorName,
      },
      workPresented: {
        "@type": "Movie",
        name: payload.movieTitle,
        dateCreated: String(payload.movieYear),
      },
    },
  }

  return (
    <LandingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="min-h-[70vh] bg-black text-white">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-[6.5rem] sm:pt-[7.5rem] pb-16">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-3">
            Weekly feature
          </p>
          <h1
            className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight mb-3"
            style={DISPLAY}
          >
            {PERFORMANCE_OF_THE_WEEK_TITLE}
          </h1>
          <p className="text-[15px] text-zinc-500 leading-relaxed mb-2 max-w-xl">
            One performance highlighted each week (Mon–Sun, Europe/Istanbul). Rate
            it and see how the community scores the craft.
          </p>
          {payload.weekStartKey ? (
            <p className="text-xs text-zinc-600 mb-10">
              Week of {payload.weekStartKey}
            </p>
          ) : (
            <p className="text-xs text-zinc-600 mb-10">Resets every Monday.</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,220px)_1fr] gap-8 sm:gap-10 lg:gap-12 items-start border-t border-white/[0.06] pt-10">
            <div className="relative mx-auto sm:mx-0 w-[180px] sm:w-full aspect-[2/3] overflow-hidden rounded-md border border-white/[0.1] bg-zinc-950">
              {poster ? (
                <FixedFillImage
                  src={poster}
                  alt={`${payload.actorName}${character !== "Unknown" ? ` as ${character}` : ""} in ${payload.movieTitle}`}
                  width={220}
                  height={330}
                  className="object-cover"
                  priority
                />
              ) : null}
            </div>

            <div className="text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-3.5">
                {actorImage ? (
                  <div className="relative w-12 sm:w-14 aspect-[2/3] overflow-hidden rounded-sm border border-white/[0.1] bg-zinc-950 shrink-0">
                    <FixedFillImage
                      src={actorImage}
                      alt={payload.actorName}
                      width={56}
                      height={84}
                      className="object-cover object-top"
                    />
                  </div>
                ) : null}
                <h2
                  className="text-3xl sm:text-4xl font-bold text-white leading-[1.1] tracking-tight"
                  style={DISPLAY}
                >
                  {actorHref ? (
                    <Link
                      href={actorHref}
                      className="hover:text-[#FFD700] transition-colors"
                    >
                      {payload.actorName}
                    </Link>
                  ) : (
                    payload.actorName
                  )}
                </h2>
              </div>

              {character !== "Unknown" ? (
                <p className="mt-3 text-base sm:text-lg text-zinc-300">
                  as <span className="text-[#FFD700] font-medium">{character}</span>
                </p>
              ) : null}

              <p className="mt-1 text-sm sm:text-base text-zinc-500">
                {movieHref ? (
                  <Link href={movieHref} className="hover:text-zinc-300 transition-colors">
                    {payload.movieTitle}
                  </Link>
                ) : (
                  payload.movieTitle
                )}
                {payload.movieYear ? ` · ${payload.movieYear}` : ""}
              </p>

              {payload.avgScore10 != null && payload.ratingCount > 0 ? (
                <div className="mt-6 inline-flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 rounded-md border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                  <span className="text-2xl font-bold tabular-nums text-[#FFD700]" style={DISPLAY}>
                    {payload.avgScore10}
                    <span className="text-base text-zinc-500 font-normal"> / 10</span>
                  </span>
                  <span className="text-sm text-zinc-500">
                    Community score · {payload.ratingCount} rating
                    {payload.ratingCount === 1 ? "" : "s"}
                  </span>
                </div>
              ) : (
                <p className="mt-6 text-sm text-zinc-500">
                  No community score yet — be one of the first to rate it.
                </p>
              )}

              <p className="mt-6 text-[15px] sm:text-base text-zinc-400 leading-relaxed max-w-lg mx-auto sm:mx-0">
                Separate the performance from the film. Use a quick score or five
                Oscar-inspired criteria: emotional range, believability, technical
                skill, screen presence, and chemistry.
              </p>

              <Link href={payload.rateHref} prefetch={false} className="mt-8 inline-flex">
                <span
                  className="inline-flex items-center gap-2 px-7 sm:px-8 py-3.5 rounded-md text-black text-sm sm:text-base font-bold tracking-wide transition-transform hover:scale-[1.02] min-h-[44px]"
                  style={{ background: GOLD }}
                >
                  Rate this performance
                  <FaArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>

              <p className="mt-6 text-xs text-zinc-600">
                <Link href="/discover" className="hover:text-zinc-400 transition-colors">
                  Browse more performances
                </Link>
                {" · "}
                <Link href="/leaderboard" className="hover:text-zinc-400 transition-colors">
                  Weekly leaderboard
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    </LandingLayout>
  )
}
