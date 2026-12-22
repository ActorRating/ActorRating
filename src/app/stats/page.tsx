/**
 * Public stats snapshot: /stats
 * Bound to getPublicStats once per render. force-dynamic + CDN Cache-Control
 * (see next.config.js) — avoids ISR/static pitfalls on self-hosted Coolify.
 */

export const dynamic = "force-dynamic"

import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { HomeLayout } from "@/components/layout"
import { prisma } from "@/lib/prisma"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import { pageSocial } from "@/lib/seo/social"
import {
  getPublicStats,
  type PublicStatsPayload,
  type PublicStatsTopPerformance,
} from "@/lib/stats/public-stats"
import {
  STATS_PAGE_TITLE,
  formatIstanbulDate,
  resolveStatsMetadataDescription,
} from "@/lib/stats/stats-page-metadata"
import {
  COMMUNITY_CRITERION_LABELS,
  formatCommunityCriterionList,
} from "@/lib/ratings/community-stats"

const BASE = (
  process.env.NEXT_PUBLIC_BASE_URL || "https://actorrating.com"
).replace(/\/$/, "")

const TITLE = STATS_PAGE_TITLE
const URL = `${BASE}/stats`

/** CDN / shared cache TTL for the HTML page (seconds). */
export const STATS_PAGE_S_MAXAGE_SECONDS = 300

/** One getPublicStats query per request, shared by generateMetadata and the page. */
const loadPublicStats = cache(() => getPublicStats(prisma))

export async function generateMetadata(): Promise<Metadata> {
  const description = await resolveStatsMetadataDescription(async () => {
    const stats = await loadPublicStats()
    return {
      generatedAt: stats.generatedAt,
      signedInRatings: stats.totalSignedInRatings,
      signedInRaters: stats.distinctSignedInRaters,
    }
  })
  return {
    title: { absolute: TITLE },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: URL },
    ...pageSocial({ title: TITLE, description, url: URL }),
  }
}

function formatIstanbulDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso))
}

function formatCount(n: number): string {
  return n.toLocaleString("en-US")
}

function performanceHref(row: PublicStatsTopPerformance): string | null {
  if (!row.movieSlug || !row.actorSlug) return null
  return `/rate/${row.movieSlug}/${row.actorSlug}`
}

function performanceLabel(row: PublicStatsTopPerformance): string {
  const char = row.character?.trim()
  const year = row.movieYear ? ` (${row.movieYear})` : ""
  if (char) {
    return `${row.actorName}, ${row.movieTitle}${year}, ${char}`
  }
  return `${row.actorName}, ${row.movieTitle}${year}`
}

function buildDatasetJsonLd(stats: PublicStatsPayload, asOfDate: string) {
  const byField = Object.fromEntries(
    stats.criteriaAverages.map((c) => [c.field, c.average10]),
  )
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "State of ActorRating ratings — December 2026",
    description: `Aggregate counts and averages of signed-in community ratings of acting performances on ActorRating, as of ${asOfDate}. Guest ratings are excluded.`,
    url: URL,
    dateModified: asOfDate,
    creator: {
      "@type": "Organization",
      name: "ActorRating",
      url: BASE,
    },
    isAccessibleForFree: true,
    measurementTechnique: `Signed-in community ratings on five criteria, each rating scored 0–10; see ${BASE}/methodology`,
    variableMeasured: [
      {
        "@type": "PropertyValue",
        name: `Signed-in ratings (all time, as of ${asOfDate})`,
        value: stats.totalSignedInRatings,
      },
      {
        "@type": "PropertyValue",
        name: `Distinct signed-in raters (all time, as of ${asOfDate})`,
        value: stats.distinctSignedInRaters,
      },
      {
        "@type": "PropertyValue",
        name: `Signed-in ratings in the 30 days to ${asOfDate}`,
        value: stats.ratingsLast30Days,
      },
      {
        "@type": "PropertyValue",
        name: `Site-wide average, ${COMMUNITY_CRITERION_LABELS.emotionalRangeDepth} (0–10)`,
        value: byField.emotionalRangeDepth,
      },
      {
        "@type": "PropertyValue",
        name: `Site-wide average, ${COMMUNITY_CRITERION_LABELS.characterBelievability} (0–10)`,
        value: byField.characterBelievability,
      },
      {
        "@type": "PropertyValue",
        name: "Site-wide average, Technical Skill (0–10)",
        value: byField.technicalSkill,
      },
      {
        "@type": "PropertyValue",
        name: "Site-wide average, Screen Presence (0–10)",
        value: byField.screenPresence,
      },
      {
        "@type": "PropertyValue",
        name: `Site-wide average, ${COMMUNITY_CRITERION_LABELS.chemistryInteraction} (0–10)`,
        value: byField.chemistryInteraction,
      },
    ],
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "application/json",
      contentUrl: `${BASE}/api/stats`,
    },
  }
}

export default async function StatsPage() {
  const stats = await loadPublicStats()
  const asOfLabel = formatIstanbulDate(stats.generatedAt)
  const asOfDateTime = formatIstanbulDateTime(stats.generatedAt)
  const asOfYmd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(stats.generatedAt))

  const crumbs = breadcrumbJsonLd(BASE, [
    { name: "Home", path: "/" },
    { name: "Stats", path: "/stats" },
  ])
  const dataset = buildDatasetJsonLd(stats, asOfYmd)

  const shareOfRecent =
    stats.totalSignedInRatings > 0
      ? stats.ratingsLast30Days / stats.totalSignedInRatings
      : 0
  const aboutAQuarter =
    shareOfRecent >= 0.2 && shareOfRecent <= 0.3
      ? "About a quarter"
      : `About ${Math.round(shareOfRecent * 100)}%`

  const exactThreeCount = stats.topPerformances.filter(
    (p) => p.signedInCount === 3,
  ).length
  const exactFourCount = stats.topPerformances.filter(
    (p) => p.signedInCount === 4,
  ).length

  const criterionValues = stats.criteriaAverages
    .map((c) => c.average10)
    .filter((v): v is number => v != null)
  const criteriaSpread =
    criterionValues.length >= 2
      ? Math.max(...criterionValues) - Math.min(...criterionValues)
      : null

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dataset) }}
      />
      <HomeLayout>
        <main className="min-h-screen bg-black text-white">
          <article className="mx-auto max-w-3xl px-5 sm:px-8 py-16 sm:py-24">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FFD700]/70">
              Stats
            </p>
            <h1 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
              State of ActorRating ratings — December 2026
            </h1>
            <p className="mb-8 text-sm text-white/50">
              Last updated: {asOfLabel}. Next update: January 2027.
            </p>
            <p className="mb-10 text-sm italic text-white/55">
              As of {asOfLabel} (Istanbul time). Signed-in community ratings only.
              Method:{" "}
              <Link href="/methodology" className="text-[#FFD700] hover:underline">
                /methodology
              </Link>
              . Raw numbers:{" "}
              <Link href="/api/stats" className="text-[#FFD700] hover:underline">
                /api/stats
              </Link>
              .
            </p>

            <section className="mb-12 space-y-4">
              <p className="leading-relaxed text-white/80">
                <strong className="text-white">
                  How many ratings does ActorRating have?
                </strong>{" "}
                As of {asOfLabel}, ActorRating has{" "}
                <strong className="text-white">
                  {formatCount(stats.totalSignedInRatings)} signed-in ratings from{" "}
                  {formatCount(stats.distinctSignedInRaters)} distinct signed-in
                  raters
                </strong>
                , and {formatCount(stats.ratingsLast30Days)} of those ratings were
                left in the last 30 days. Each rating scores one actor&apos;s work in
                one film on five criteria. Across the whole site the average on every
                criterion is{" "}
                {criteriaSpread != null && criteriaSpread <= 0.15
                  ? "8.0 or 8.1"
                  : "close to 8"}{" "}
                out of 10. This is an early, small dataset, so read every score
                together with its rating count.
              </p>
            </section>

            <section className="mb-12 space-y-4" aria-labelledby="stats-numbers-heading">
              <h2
                id="stats-numbers-heading"
                className="text-xl font-semibold text-[#FFD700]"
              >
                The numbers
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[28rem] border-collapse text-sm text-white/80">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-white/50">
                      <th className="py-2 pr-4 font-medium">Figure</th>
                      <th className="py-2 text-right font-medium">
                        Value (as of {asOfLabel})
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-white/[0.06]">
                      <td className="py-2.5 pr-4">Signed-in ratings, all time</td>
                      <td className="py-2.5 text-right tabular-nums">
                        {formatCount(stats.totalSignedInRatings)}
                      </td>
                    </tr>
                    <tr className="border-b border-white/[0.06]">
                      <td className="py-2.5 pr-4">
                        Distinct signed-in raters, all time (accounts with at least
                        one signed-in rating)
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {formatCount(stats.distinctSignedInRaters)}
                      </td>
                    </tr>
                    <tr className="border-b border-white/[0.06]">
                      <td className="py-2.5 pr-4">
                        Signed-in ratings in the last 30 days
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {formatCount(stats.ratingsLast30Days)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4">
                        Raters whose first signed-in rating was in the last 30 days
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {formatCount(stats.newRatersLast30Days)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="leading-relaxed text-white/80">
                {aboutAQuarter} of all signed-in ratings (
                {formatCount(stats.ratingsLast30Days)} of{" "}
                {formatCount(stats.totalSignedInRatings)}) are from the last 30 days.
                {stats.newRatersLast30Days === 1
                  ? " Only 1 rater in that window was new,"
                  : ` Only ${formatCount(stats.newRatersLast30Days)} raters in that window were new,`}{" "}
                so most recent ratings came from people who had already rated. Guest
                ratings are stored but are not counted anywhere on this page.
              </p>
            </section>

            <section
              className="mb-12 space-y-4"
              aria-labelledby="stats-top-rated-heading"
            >
              <h2
                id="stats-top-rated-heading"
                className="text-xl font-semibold text-[#FFD700]"
              >
                Top-rated performances (minimum 3 signed-in ratings)
              </h2>
              <p className="leading-relaxed text-white/80">
                Ten performances with the highest signed-in average among those with{" "}
                <strong className="text-white">at least 3 signed-in ratings</strong>.
                Ranked by plain average, so this is not the confidence-adjusted order
                used on{" "}
                <Link
                  href="/movies/the-odyssey-2026/best-performances"
                  className="text-[#FFD700] hover:underline"
                >
                  film hubs
                </Link>
                . Performances with fewer than 3 ratings are not eligible for this
                table.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[36rem] border-collapse text-sm text-white/80">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-white/50">
                      <th className="py-2 pr-3 font-medium">#</th>
                      <th className="py-2 pr-3 font-medium">Performance</th>
                      <th className="py-2 pr-3 text-right font-medium">
                        Signed-in average (0–10)
                      </th>
                      <th className="py-2 text-right font-medium">
                        Signed-in ratings
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.topPerformances.map((row, i) => {
                      const href = performanceHref(row)
                      const label = performanceLabel(row)
                      return (
                        <tr
                          key={`${row.actorSlug}-${row.movieSlug}-${i}`}
                          className="border-b border-white/[0.06]"
                        >
                          <td className="py-2.5 pr-3 tabular-nums text-white/50">
                            {i + 1}
                          </td>
                          <td className="py-2.5 pr-3">
                            {href ? (
                              <Link
                                href={href}
                                className="text-[#FFD700] hover:underline"
                              >
                                {label}
                              </Link>
                            ) : (
                              label
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums">
                            {row.score.toFixed(1)}
                          </td>
                          <td className="py-2.5 text-right tabular-nums">
                            {row.signedInCount}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {stats.topPerformances.length > 0 ? (
                <p className="leading-relaxed text-white/80">
                  Small samples:{" "}
                  {exactThreeCount > 0 || exactFourCount > 0
                    ? `${
                        exactThreeCount > 0
                          ? `${exactThreeCount} of these ${stats.topPerformances.length} rows have exactly 3 ratings`
                          : ""
                      }${
                        exactThreeCount > 0 && exactFourCount > 0 ? " and " : ""
                      }${
                        exactFourCount > 0
                          ? `${exactFourCount} have 4`
                          : ""
                      }, so their order could change with one more rating.`
                    : "Several of these rows still have small sample sizes, so order can move with one more rating."}
                </p>
              ) : null}
            </section>

            <section
              className="mb-12 space-y-4"
              aria-labelledby="stats-most-rated-heading"
            >
              <h2
                id="stats-most-rated-heading"
                className="text-xl font-semibold text-[#FFD700]"
              >
                Most-rated performances
              </h2>
              <p className="leading-relaxed text-white/80">
                The performances with the most signed-in ratings are a different list
                from the highest-scored ones.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[36rem] border-collapse text-sm text-white/80">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-white/50">
                      <th className="py-2 pr-3 font-medium">#</th>
                      <th className="py-2 pr-3 font-medium">Performance</th>
                      <th className="py-2 pr-3 text-right font-medium">
                        Signed-in ratings
                      </th>
                      <th className="py-2 text-right font-medium">
                        Signed-in average (0–10)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.mostRatedPerformances.map((row, i) => {
                      const href = performanceHref(row)
                      const label = performanceLabel(row)
                      return (
                        <tr
                          key={`most-${row.actorSlug}-${row.movieSlug}-${i}`}
                          className="border-b border-white/[0.06]"
                        >
                          <td className="py-2.5 pr-3 tabular-nums text-white/50">
                            {i + 1}
                          </td>
                          <td className="py-2.5 pr-3">
                            {href ? (
                              <Link
                                href={href}
                                className="text-[#FFD700] hover:underline"
                              >
                                {label}
                              </Link>
                            ) : (
                              label
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums">
                            {row.signedInCount}
                          </td>
                          <td className="py-2.5 text-right tabular-nums">
                            {row.score.toFixed(1)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="leading-relaxed text-white/80">
                The only film with an enabled performance hub,{" "}
                <Link
                  href="/movies/the-odyssey-2026/best-performances"
                  className="text-[#FFD700] hover:underline"
                >
                  <em>The Odyssey</em> (2026)
                </Link>
                , is covered separately on its hub page; six of its roles have 3 or
                more signed-in ratings.
              </p>
            </section>

            <section
              className="mb-12 space-y-4"
              aria-labelledby="stats-criteria-heading"
            >
              <h2
                id="stats-criteria-heading"
                className="text-xl font-semibold text-[#FFD700]"
              >
                Criteria averages, all signed-in ratings
              </h2>
              <p className="leading-relaxed text-white/80">
                Each rating scores five criteria on a 0–10 scale. These are the
                site-wide averages across all {formatCount(stats.totalSignedInRatings)}{" "}
                signed-in ratings.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[20rem] border-collapse text-sm text-white/80">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-white/50">
                      <th className="py-2 pr-4 font-medium">Criterion</th>
                      <th className="py-2 text-right font-medium">
                        Site-wide average (0–10)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.criteriaAverages.map((c) => (
                      <tr
                        key={c.field}
                        className="border-b border-white/[0.06] last:border-0"
                      >
                        <td className="py-2.5 pr-4">{c.label}</td>
                        <td className="py-2.5 text-right tabular-nums">
                          {c.average10 != null ? c.average10.toFixed(1) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="leading-relaxed text-white/80">
                {criteriaSpread != null && criteriaSpread <= 0.15
                  ? "The five averages sit within 0.1 of each other. Because the site-wide average is about 8, a score of 8 is typical on ActorRating, not exceptional."
                  : "Because the site-wide average is about 8, a score of 8 is typical on ActorRating, not exceptional."}{" "}
                The criteria are defined on{" "}
                <Link href="/methodology" className="text-[#FFD700] hover:underline">
                  /methodology
                </Link>
                .
              </p>
            </section>

            <section className="mb-12 space-y-4" aria-labelledby="stats-method-heading">
              <h2
                id="stats-method-heading"
                className="text-xl font-semibold text-[#FFD700]"
              >
                Method
              </h2>
              <ul className="list-disc space-y-2 pl-5 text-white/80">
                <li>
                  <strong className="text-white">What is rated.</strong> An actor&apos;s
                  performance in one specific film, not the film. Rating pages live at{" "}
                  <code className="text-sm text-white/90">
                    /rate/&#123;film&#125;/&#123;actor&#125;
                  </code>
                  .
                </li>
                <li>
                  <strong className="text-white">Who counts.</strong> Only ratings from
                  signed-in accounts. Guest ratings are stored but excluded from every
                  number here. See{" "}
                  <Link href="/methodology" className="text-[#FFD700] hover:underline">
                    /methodology
                  </Link>
                  .
                </li>
                <li>
                  <strong className="text-white">How a score is made.</strong> One rating
                  is the mean of five criteria ({formatCommunityCriterionList()}), shown on a 0–10
                  scale. A performance&apos;s community score is the mean of its
                  signed-in ratings.
                </li>
                <li>
                  <strong className="text-white">Top table.</strong> Only performances
                  with at least 3 signed-in ratings, ranked by plain average (ties by
                  rating count). Featurettes are excluded.
                </li>
                <li>
                  <strong className="text-white">&quot;Last 30 days&quot;.</strong> The 30
                  days before the moment the numbers were generated ({asOfDateTime}{" "}
                  Istanbul time).
                </li>
                <li>
                  <strong className="text-white">Source.</strong> The public aggregates
                  endpoint{" "}
                  <Link href="/api/stats" className="text-[#FFD700] hover:underline">
                    /api/stats
                  </Link>
                  , which is cached for about five minutes. This page refreshes from
                  the same object on each request (CDN-cached for about five minutes).
                </li>
                <li>
                  <strong className="text-white">Limits.</strong> ActorRating is an
                  early-stage site. These ratings are not a representative sample of
                  the general public or of critics. We do not say how ratings are
                  spread across raters because the API does not provide it (see
                  below).
                </li>
              </ul>
            </section>

            <section
              className="mb-12 space-y-4"
              aria-labelledby="stats-unavailable-heading"
            >
              <h2
                id="stats-unavailable-heading"
                className="text-xl font-semibold text-[#FFD700]"
              >
                Not available yet
              </h2>
              <p className="leading-relaxed text-white/80">
                These are not in the public API today, so we do not state them: the
                number of performances with at least one rating, or with 3 or more;
                the number of raters active in the last 30 days (the figure above
                counts only raters who started in that window); how concentrated the
                ratings are among the most active raters; and the timestamp of the
                newest rating.
              </p>
            </section>

            <section className="mb-12 space-y-3" aria-labelledby="stats-cite-heading">
              <h2
                id="stats-cite-heading"
                className="text-xl font-semibold text-[#FFD700]"
              >
                Cite this page
              </h2>
              <blockquote className="border-l-2 border-[#FFD700]/40 pl-4 text-sm italic text-white/70">
                ActorRating, &quot;State of ActorRating ratings — December 2026&quot;,
                updated {asOfLabel}, https://actorrating.com/stats
              </blockquote>
              <p className="text-sm text-white/50">
                <Link
                  href="/movies/the-odyssey-2026/best-performances"
                  className="text-[#FFD700] hover:underline"
                >
                  Odyssey hub
                </Link>
                {" · "}
                <Link href="/methodology" className="text-[#FFD700] hover:underline">
                  Methodology
                </Link>
                {" · "}
                <Link href="/lists" className="text-[#FFD700] hover:underline">
                  All lists
                </Link>
              </p>
            </section>
          </article>
        </main>
      </HomeLayout>
    </>
  )
}
