import { TWITTER_CREATOR } from "@/lib/seo/social"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { HomeLayout } from "@/components/layout"
import { FixedFillImage } from "@/components/media/FixedFillImage"
import { loadListBySlug, loadAllLists, renderMarkdownToHtml } from "@/lib/lists/load-lists"
import { enrichListEntries } from "@/lib/lists/enrich-entries"
import { assignListRanks } from "@/lib/lists/rank-entries"
import { computeRelatedLists } from "@/lib/lists/related-lists"
import { RatePerformanceCTA } from "@/components/rating/RatePerformanceCTA"
import { siteOgImageMeta } from "@/lib/seo/og-site-url"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
/** On-demand ISR (empty params) so anonymous HTML can carry short s-maxage. */
export const revalidate = 60

export function generateStaticParams() {
  return []
}

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") || "https://actorrating.com"

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const list = loadListBySlug(slug)
  if (!list) {
    return { title: "List Not Found", robots: { index: false, follow: true } }
  }
  const url = `${BASE_URL}/lists/${list.slug}`
  const ogImage = siteOgImageMeta("list", { slug: list.slug }, list.title)

  return {
    title: list.title,
    description: list.description,
    alternates: { canonical: url },
    openGraph: {
      title: list.title,
      description: list.description,
      url,
      type: "article",
      publishedTime: list.publishedAt.toISOString(),
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image", creator: TWITTER_CREATOR,
      title: list.title,
      description: list.description,
      images: [ogImage.url],
    },
  }
}

export default async function ListPage({ params }: Props) {
  const { slug } = await params
  const list = loadListBySlug(slug)
  if (!list) notFound()

  let enriched
  try {
    enriched = await enrichListEntries(list.entries, list.slug)
  } catch (err) {
    console.error(`[lists:${list.slug}] Failed to enrich entries from DB:`, err)
    enriched = list.entries.map((entry) => ({
      actorSlug: entry.actorSlug,
      movieSlug: entry.movieSlug,
      actorName: entry.actorSlug,
      movieTitle: entry.movieSlug,
      movieYear: null as number | null,
      actorImageUrl: null as string | null,
      moviePosterUrl: null as string | null,
      movieCriticAggregate: null as number | null,
      actorPath: `/actors/${entry.actorSlug}`,
      hubPath: null as string | null,
      ratePath: `/rate/${entry.movieSlug}/${entry.actorSlug}`,
      communityAvg10: null as number | null,
      communityRatingCount: 0,
      tier: null as string | null,
      indexable: false,
      exists: false,
      warning: "DB enrichment unavailable",
    }))
  }
  const display = assignListRanks(
    enriched.map((entry, index) => ({
      ...entry,
      commentary: list.entryMarkdown[index] ?? "",
    })),
    list.rankMinRatings,
  )
  const introHtml = renderMarkdownToHtml(list.introMarkdown)
  const pageUrl = `${BASE_URL}/lists/${list.slug}`

  const jsonLdItems = display
    .filter(({ entry }) => entry.exists)
    .map(({ entry }, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: `${entry.actorName} in ${entry.movieTitle}`,
      url: `${BASE_URL}${entry.ratePath}`,
    }))

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: list.title,
    description: list.description,
    url: pageUrl,
    numberOfItems: jsonLdItems.length,
    itemListElement: jsonLdItems,
  }

  const crumbs = breadcrumbJsonLd(BASE_URL, [
    { name: "Home", path: "/" },
    { name: "Lists", path: "/lists" },
    { name: list.title, path: `/lists/${list.slug}` },
  ])

  const heroEntries = display.map((item) => item.entry)
  const heroPoster = heroEntries.find((e) => e.moviePosterUrl)?.moviePosterUrl
  const heroActor = heroEntries.find((e) => e.actorImageUrl)?.actorImageUrl ?? null

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeLayout>
        <main className="min-h-screen bg-black text-white">
          {/* Atmosphere strip — poster wash behind the title */}
          <div className="relative overflow-hidden border-b border-white/[0.06]">
            {heroPoster && (
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                <FixedFillImage
                  src={heroPoster}
                  alt=""
                  width={640}
                  height={360}
                  className="object-cover object-top opacity-[0.22] scale-110 blur-sm"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/85 to-black" />
                <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/40" />
              </div>
            )}

            <div className="relative max-w-4xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 sm:pb-16">
              <nav className="mb-8 text-sm text-zinc-500">
                <Link href="/lists" className="hover:text-[#FFD700] transition-colors">
                  Lists
                </Link>
                <span className="mx-2 text-zinc-700">/</span>
                <span className="text-zinc-400 line-clamp-1">{list.title}</span>
              </nav>

              <div className="flex flex-col sm:flex-row gap-8 sm:gap-10 items-start">
                {heroActor && (
                  <div className="relative w-28 sm:w-36 shrink-0 aspect-[2/3] overflow-hidden rounded-sm ring-1 ring-white/10 shadow-2xl shadow-black/60">
                    <FixedFillImage
                      src={heroActor}
                      alt=""
                      width={144}
                      height={216}
                      className="object-cover object-top"
                      priority
                    />
                  </div>
                )}
                <header className="min-w-0 flex-1">
                  <p
                    className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3"
                    style={{ color: "#FFD700" }}
                  >
                    ActorRating List
                  </p>
                  <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-4 leading-[1.1]">
                    {list.title}
                  </h1>
                  <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-2xl mb-5">
                    {list.description}
                  </p>
                  <time
                    dateTime={list.publishedAt.toISOString()}
                    className="text-xs uppercase tracking-wider text-zinc-600"
                  >
                    {list.publishedAt.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </time>
                </header>
              </div>
            </div>
          </div>

          <article className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
            {introHtml && (
              <div
                className="prose-lists mb-16 text-base sm:text-lg leading-relaxed text-zinc-400 max-w-3xl [&_p]:mb-4 [&_a]:text-[#FFD700] [&_a]:underline-offset-2 hover:[&_a]:underline [&_strong]:text-zinc-200"
                dangerouslySetInnerHTML={{ __html: introHtml }}
              />
            )}

            <ol className="space-y-0 list-none p-0 m-0">
              {display.map(({ entry, rank }, index) => {
                const commentaryHtml = renderMarkdownToHtml(entry.commentary)
                const yearPart = entry.movieYear ? ` (${entry.movieYear})` : ""
                const actorImg = entry.actorImageUrl
                const poster = entry.moviePosterUrl

                return (
                  <li
                    key={`${entry.movieSlug}:${entry.actorSlug}`}
                    className="grid grid-cols-1 sm:grid-cols-[7.5rem_1fr] gap-5 sm:gap-7 py-10 sm:py-12 border-t border-white/[0.07]"
                  >
                    <div className="flex sm:flex-col gap-3">
                      <div className="relative w-20 sm:w-full aspect-[2/3] overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-white/10 shrink-0">
                        {actorImg ? (
                          <FixedFillImage
                            src={actorImg}
                            alt={entry.actorName}
                            width={120}
                            height={180}
                            priority={index === 0}
                            className="object-cover object-top"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-zinc-700 text-xs">
                            —
                          </div>
                        )}
                      </div>
                      {poster && (
                        <div className="relative w-14 sm:w-full aspect-[2/3] overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-white/10 opacity-80 shrink-0 hidden sm:block">
                          <FixedFillImage
                            src={poster}
                            alt={entry.movieTitle}
                            width={120}
                            height={180}
                            className="object-cover object-top"
                          />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-[0.22em] uppercase mb-2 text-zinc-600">
                        {rank != null
                          ? `#${String(rank).padStart(2, "0")}`
                          : entry.communityRatingCount > 0
                            ? "Early score"
                            : "Not yet rated"}
                      </p>
                      <h2 className="text-xl sm:text-2xl font-bold text-white mb-3 leading-snug">
                        <Link
                          href={entry.actorPath}
                          className="hover:text-[#FFD700] transition-colors"
                        >
                          {entry.actorName}
                        </Link>
                        <span className="text-zinc-600 font-medium"> in </span>
                        {entry.hubPath ? (
                          <Link
                            href={entry.hubPath}
                            className="hover:text-[#FFD700] transition-colors"
                          >
                            {entry.movieTitle}
                            {yearPart}
                          </Link>
                        ) : (
                          <span>
                            {entry.movieTitle}
                            {yearPart}
                          </span>
                        )}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm mb-5">
                        <RatePerformanceCTA
                          rateUrl={entry.ratePath}
                          variant="inline"
                          performanceId={`${entry.movieSlug}:${entry.actorSlug}`}
                          className="flex-shrink-0"
                        />
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-400">
                          {entry.communityAvg10 != null && entry.communityRatingCount > 0 ? (
                            <span>
                              Community{" "}
                              <span className="text-white font-semibold tabular-nums">
                                {entry.communityAvg10}/10
                              </span>
                              <span className="text-zinc-600">
                                {" "}
                                ({entry.communityRatingCount})
                              </span>
                            </span>
                          ) : (
                            <span className="text-zinc-600">Community: not yet rated</span>
                          )}
                          {entry.movieCriticAggregate != null && (
                            <span className="text-zinc-600">
                              Film Critic Aggregate{" "}
                              <span className="tabular-nums text-zinc-400">
                                {entry.movieCriticAggregate.toFixed(1)}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      {commentaryHtml && (
                        <div
                          className="prose-lists text-base leading-relaxed text-zinc-400 max-w-2xl [&_p]:mb-3 [&_a]:text-[#FFD700] [&_strong]:text-zinc-200"
                          dangerouslySetInnerHTML={{ __html: commentaryHtml }}
                        />
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>

            {/* Related actors block */}
            <div className="mt-16 pt-8 border-t border-white/[0.07]">
              <h3 className="text-sm font-bold tracking-wider uppercase text-zinc-500 mb-4">
                Related Actors
              </h3>
              <div className="flex flex-wrap gap-2">
                {enriched
                  .filter((e) => e.exists)
                  .reduce((unique, entry) => {
                    if (!unique.some((u) => u.actorSlug === entry.actorSlug)) {
                      unique.push(entry)
                    }
                    return unique
                  }, [] as typeof enriched)
                  .map((entry) => (
                    <Link
                      key={entry.actorSlug}
                      href={entry.actorPath}
                      className="px-3 py-1.5 text-sm bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-[#FFD700] rounded transition-colors ring-1 ring-white/5"
                    >
                      {entry.actorName}
                    </Link>
                  ))}
              </div>
            </div>

            {/* Related lists block */}
            {(() => {
              const allLists = loadAllLists()
              const excludeSlugs =
                list.slug === "how-to-rate-an-acting-performance"
                  ? []
                  : ["how-to-rate-an-acting-performance"]

              const relatedLists = computeRelatedLists(list, allLists, {
                maxCount: 3,
                excludeSlugs,
              })

              const standingLinks = [
                { slug: "methodology", title: "Methodology", href: "/methodology" },
                ...(list.slug !== "how-to-rate-an-acting-performance"
                  ? [
                      {
                        slug: "how-to-rate-an-acting-performance",
                        title: "How to Rate an Acting Performance",
                        href: "/lists/how-to-rate-an-acting-performance",
                      },
                    ]
                  : []),
              ]

              return (
                <div className="mt-12 pt-8 border-t border-white/[0.07]">
                  <h3 className="text-sm font-bold tracking-wider uppercase text-zinc-500 mb-4">
                    Related Lists
                  </h3>
                  <ul className="space-y-2.5">
                    {standingLinks.map((link) => (
                      <li key={link.slug}>
                        <Link
                          href={link.href}
                          className="text-sm text-zinc-400 hover:text-[#FFD700] transition-colors underline-offset-2 hover:underline"
                        >
                          {link.title}
                        </Link>
                      </li>
                    ))}
                    {relatedLists.map((related) => (
                      <li key={related.slug}>
                        <Link
                          href={`/lists/${related.slug}`}
                          className="text-sm text-zinc-400 hover:text-[#FFD700] transition-colors underline-offset-2 hover:underline"
                        >
                          {related.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })()}

            <div className="mt-12 pt-8 border-t border-white/[0.07]">
              <Link
                href="/lists"
                className="text-sm text-zinc-500 hover:text-[#FFD700] transition-colors"
              >
                ← All lists
              </Link>
            </div>
          </article>
        </main>
      </HomeLayout>
    </>
  )
}
