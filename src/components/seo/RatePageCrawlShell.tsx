import React from "react"
import Link from "next/link"
import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
  MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE,
  type CommunityStatField,
  type CommunityStatsResult,
} from "@/lib/ratings/community-stats"

type Props = {
  actorName: string
  actorHref: string
  movieTitle: string
  movieHref: string
  movieYear: number
  character?: string | null
  director?: string | null
  /** Signed-in community stats from the same query as /api/ratings/community-stats. */
  communityStats?: CommunityStatsResult | null
}

function formatLastUpdated(iso: string | null | undefined): string | null {
  if (!iso) return null
  const day = iso.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null
}

/**
 * SSR crawlable summary — placed below the rating UI so the hero layout stays intact.
 * When community stats are provided, emits a real signed-in mean + count (or an honest
 * "not enough ratings yet" message) so no-JS crawlers see scores without the client loader.
 */
export default function RatePageCrawlShell({
  actorName,
  actorHref,
  movieTitle,
  movieHref,
  movieYear,
  character,
  director,
  communityStats = null,
}: Props) {
  const role =
    character?.trim() && character.trim().toLowerCase() !== "unknown"
      ? character.trim()
      : null

  const count = communityStats?.count ?? 0
  const avg10 = communityStats?.avg10 ?? null
  const showScore =
    communityStats != null &&
    count >= MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE &&
    avg10 != null &&
    avg10 > 0
  const dimensions =
    communityStats && "dimensions" in communityStats
      ? communityStats.dimensions
      : null
  const lastUpdatedLabel = formatLastUpdated(communityStats?.lastUpdated ?? null)
  const ratingWord = count === 1 ? "rating" : "ratings"

  return (
    <section
      aria-label="Performance overview"
      className="mx-auto mt-10 w-full max-w-[900px] space-y-3 px-3 sm:px-6"
    >
      <div className="space-y-1 border-t border-white/[0.06] pt-8 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">
          Performance
        </p>
        <h1 className="text-lg font-semibold tracking-tight text-zinc-100 sm:text-xl">
          Rate {actorName} in {movieTitle} ({movieYear})
        </h1>
      </div>
      <p className="mx-auto max-w-2xl text-center text-sm leading-relaxed text-zinc-500">
        Rate{" "}
        <Link href={actorHref} className="text-zinc-300 transition hover:text-[#FFD700]">
          {actorName}
        </Link>
        {role ? (
          <>
            {" "}
            as <span className="text-zinc-400">{role}</span>
          </>
        ) : null}{" "}
        in{" "}
        <Link href={movieHref} className="text-zinc-300 transition hover:text-[#FFD700]">
          {movieTitle} ({movieYear})
        </Link>
        {director && director.toLowerCase() !== "unknown" ? <> · {director}</> : null}. Community
        scores use Emotional Impact, Character Depth, Technical Skill, Screen Presence, and
        Originality — acting craft, not overall film quality.
      </p>

      {communityStats != null ? (
        <div
          aria-label="Community rating summary"
          className="mx-auto max-w-2xl space-y-3 border-t border-white/[0.06] pt-6 text-center"
        >
          {showScore ? (
            <>
              {/* Single-string interpolations keep score/count contiguous in raw HTML
                  (avoids React `<!-- -->` holes that break `curl | grep 9.6/10`). */}
              <p className="text-sm leading-relaxed text-zinc-300">
                {`Community score ${avg10}/10 · ${count} ${ratingWord}`}
              </p>
              {dimensions ? (
                <ul className="mx-auto grid max-w-md gap-1.5 text-left text-sm text-zinc-400">
                  {COMMUNITY_STAT_FIELDS.map((field: CommunityStatField) => {
                    const value = dimensions[field]
                    if (value == null) return null
                    return (
                      <li
                        key={field}
                        className="flex items-center justify-between gap-3 border-b border-white/[0.04] py-1 last:border-b-0"
                      >
                        <span>{COMMUNITY_CRITERION_LABELS[field]}</span>
                        <span className="tabular-nums text-zinc-200">
                          {`${value}/10`}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
              {lastUpdatedLabel ? (
                <p className="text-xs text-zinc-600">
                  {`Last updated: ${lastUpdatedLabel}`}
                </p>
              ) : null}
            </>
          ) : count > 0 ? (
            <p className="text-sm leading-relaxed text-zinc-500">
              {`${count} signed-in ${ratingWord} so far — community average unlocks at ${MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE}`}
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-zinc-500">
              Not enough ratings yet
            </p>
          )}
        </div>
      ) : null}
    </section>
  )
}
