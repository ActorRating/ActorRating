import Link from "next/link"
import {
  getTopRatedPerformancesBySignedIn,
  type TopRatedPerformanceLink,
} from "@/lib/top-rated-community"
import { isStaticProductionBuild } from "@/lib/is-static-build"
import { prisma } from "@/lib/prisma"
import { loadAllStoriesAsync } from "@/lib/editorial/load-editorial"
import { loadAllLists } from "@/lib/lists/load-lists"
import {
  enabledHubLinksWithoutDb,
  featuredListLinksFrom,
  latestStoryLinksFrom,
  loadEnabledHubLinks,
  rankedListLinksFrom,
} from "@/lib/home-strong-pages"

const DISPLAY: React.CSSProperties = {
  fontFamily:
    'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif',
}

function scoreLabel(row: TopRatedPerformanceLink): string | null {
  if (row.avgScore10 == null || row.signedInCount <= 0) return null
  const ratingWord = row.signedInCount === 1 ? "rating" : "ratings"
  return `${row.avgScore10}/10 · ${row.signedInCount} signed-in ${ratingWord}`
}

function PerformanceList({
  rows,
  compact,
}: {
  rows: TopRatedPerformanceLink[]
  compact?: boolean
}) {
  return (
    <ul className={compact ? "space-y-2 text-sm text-zinc-300" : "space-y-2.5 text-sm sm:text-[15px] text-zinc-300"}>
      {rows.map((row) => {
        const meta = scoreLabel(row)
        const label = row.character?.trim()
          ? `${row.actorName} as ${row.character} in ${row.movieTitle}`
          : `${row.actorName} in ${row.movieTitle}`
        return (
          <li key={`${row.actorId}:${row.movieId}`} className="leading-snug">
            <Link
              href={row.href}
              className="text-zinc-200 hover:text-[#FFD700] transition-colors"
            >
              {label}
              {row.movieYear ? (
                <span className="text-zinc-500"> ({row.movieYear})</span>
              ) : null}
            </Link>
            {meta ? (
              <span className="block text-xs text-zinc-500 mt-0.5 tabular-nums">
                {meta}
              </span>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function TextLinkList({
  items,
}: {
  items: Array<{ href: string; label: string }>
}) {
  if (items.length === 0) return null
  return (
    <ul className="space-y-2 text-sm text-zinc-300">
      {items.map((item) => (
        <li key={item.href} className="leading-snug">
          <Link
            href={item.href}
            className="text-zinc-200 hover:text-[#FFD700] transition-colors"
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Discover: longer top-rated list. Throws on DB failure (caller must not swallow). */
export async function DiscoverTopRatedPerformancesSection() {
  if (isStaticProductionBuild()) return null
  const rows = await getTopRatedPerformancesBySignedIn({
    limit: 24,
    indexableOnly: true,
  })
  if (!rows.length) return null

  return (
    <section
      className="px-5 sm:px-8 lg:px-10 pb-12 sm:pb-16"
      aria-labelledby="discover-top-rated-heading"
    >
      <div className="max-w-3xl mx-auto">
        <h2
          id="discover-top-rated-heading"
          className="text-xl sm:text-2xl font-semibold text-white tracking-tight mb-2"
          style={DISPLAY}
        >
          Top rated performances
        </h2>
        <p className="text-sm text-zinc-500 mb-6">
          Ranked by signed-in community ratings. Scores shown only when ratings exist.
        </p>
        <PerformanceList rows={rows} />
        <p className="mt-6 text-sm text-zinc-500">
          <Link href="/methodology" className="hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline">
            How scores are calculated
          </Link>
        </p>
      </div>
    </section>
  )
}

/**
 * Homepage SSR strong-page links: every enabled hub, 6 featured lists, 3 latest stories.
 * Hubs come from the same allowlist the hub routes use (data-driven enablement elsewhere).
 */
export async function HomeTopRatedLinksSection() {
  if (isStaticProductionBuild()) return null

  // Hubs from DB-driven enablement (∪ override); same source as hub routes / llms.txt.
  let hubs: Awaited<ReturnType<typeof loadEnabledHubLinks>> = []
  try {
    hubs = await loadEnabledHubLinks(prisma)
  } catch {
    hubs = enabledHubLinksWithoutDb()
  }
  if (hubs.length === 0) {
    hubs = enabledHubLinksWithoutDb()
  }

  const allLists = loadAllLists()
  const rankedLists = rankedListLinksFrom(allLists)
  const lists = featuredListLinksFrom(allLists)
  const stories = latestStoryLinksFrom(await loadAllStoriesAsync())

  if (!hubs.length && !rankedLists.length && !lists.length && !stories.length) {
    return null
  }

  return (
    <section
      className="bg-black border-t border-white/10"
      aria-label="Top-rated performances, lists, and latest stories"
    >
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
        {hubs.length > 0 ? (
          <div aria-labelledby="home-top-rated-heading">
            <h2
              id="home-top-rated-heading"
              className="text-sm font-semibold tracking-[0.2em] uppercase text-zinc-400 mb-4"
            >
              Top-rated performances
            </h2>
            <TextLinkList items={hubs} />
            <p className="mt-4 text-sm text-zinc-500 space-x-4">
              <Link
                href="/methodology"
                className="hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline"
              >
                How ActorRating scores work
              </Link>
              <Link
                href="/awards"
                className="hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline"
              >
                2027 awards nominees
              </Link>
              <Link
                href="/stats"
                className="hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline"
              >
                Stats
              </Link>
            </p>
          </div>
        ) : null}

        {rankedLists.length > 0 ? (
          <div aria-labelledby="home-ranked-lists-heading">
            <h2
              id="home-ranked-lists-heading"
              className="text-sm font-semibold tracking-[0.2em] uppercase text-zinc-400 mb-4"
            >
              Ranked lists
            </h2>
            <TextLinkList items={rankedLists} />
            <p className="mt-4 text-sm text-zinc-500">
              <Link
                href="/lists"
                className="hover:text-[#FFD700] transition-colors underline underline-offset-4 decoration-zinc-700 hover:decoration-[#FFD700]/50"
              >
                All lists →
              </Link>
            </p>
          </div>
        ) : null}

        {lists.length > 0 ? (
          <div aria-labelledby="home-lists-heading">
            <h2
              id="home-lists-heading"
              className="text-sm font-semibold tracking-[0.2em] uppercase text-zinc-400 mb-4"
            >
              Lists
            </h2>
            <TextLinkList items={lists} />
            <p className="mt-4 text-sm text-zinc-500">
              <Link
                href="/lists"
                className="hover:text-[#FFD700] transition-colors underline underline-offset-4 decoration-zinc-700 hover:decoration-[#FFD700]/50"
              >
                All lists →
              </Link>
            </p>
          </div>
        ) : null}

        {stories.length > 0 ? (
          <div aria-labelledby="home-latest-stories-heading">
            <h2
              id="home-latest-stories-heading"
              className="text-sm font-semibold tracking-[0.2em] uppercase text-zinc-400 mb-4"
            >
              Latest stories
            </h2>
            <TextLinkList items={stories} />
            <p className="mt-4 text-sm text-zinc-500">
              <Link
                href="/stories"
                className="hover:text-[#FFD700] transition-colors underline underline-offset-4 decoration-zinc-700 hover:decoration-[#FFD700]/50"
              >
                All stories →
              </Link>
            </p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
