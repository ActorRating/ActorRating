import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { HomeLayout } from "@/components/layout"
import { FixedFillImage, portraitFallback } from "@/components/media/FixedFillImage"
import {
  getAwardsEvent,
  listAwardsEventSlugs,
} from "@/lib/awards/awards-2027"
import { enrichAwardsNominees } from "@/lib/awards/load-nominee-scores"
import { prisma } from "@/lib/prisma"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import { pageSocial } from "@/lib/seo/social"
import { hubBestPerformancesPath } from "@/lib/movie-best-performances/hub-allowlist"

export const revalidate = 3600

const BASE = (process.env.NEXT_PUBLIC_BASE_URL || "https://actorrating.com").replace(
  /\/$/,
  "",
)

const DISPLAY =
  'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif'

type Props = { params: Promise<{ event: string }> }

export function generateStaticParams() {
  return listAwardsEventSlugs().map((event) => ({ event }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { event: slug } = await params
  const event = getAwardsEvent(slug)
  if (!event) {
    return { title: "Awards not found", robots: { index: false, follow: true } }
  }
  const nomineeCount = event.categories.reduce((n, c) => n + c.nominees.length, 0)
  const title = `${event.shortName} acting nominees, rated by the audience | ActorRating`
  const description =
    nomineeCount > 0
      ? `${nomineeCount} film acting nominees for ${event.name}, with ActorRating community scores only when ≥3 signed-in ratings exist.`
      : `${event.name} acting nominees will be listed here from the official announcement — no predictions.`
  const url = `${BASE}/awards/${event.slug}`
  return {
    title,
    description,
    alternates: { canonical: url },
    ...pageSocial({ title, description, url }),
  }
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

export default async function AwardsEventPage({ params }: Props) {
  const { event: slug } = await params
  const event = getAwardsEvent(slug)
  if (!event) notFound()

  const pageUrl = `${BASE}/awards/${event.slug}`
  const crumbs = breadcrumbJsonLd(BASE, [
    { name: "Home", path: "/" },
    { name: "Awards", path: "/awards" },
    { name: event.shortName, path: `/awards/${event.slug}` },
  ])

  const enrichedFlat = await enrichAwardsNominees(
    prisma,
    event.categories.flatMap((cat) => cat.nominees),
  )
  let cursor = 0
  const enrichedCategories = event.categories.map((cat) => {
    const nominees = enrichedFlat.slice(cursor, cursor + cat.nominees.length)
    cursor += cat.nominees.length
    return { ...cat, nominees }
  })

  const flatItems = enrichedCategories.flatMap((cat) =>
    cat.nominees.map((nom) => ({
      name: `${nom.actorName} — ${nom.filmTitle}`,
      url: nom.ratePath ? `${BASE}${nom.ratePath}` : pageUrl,
    })),
  )

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${event.shortName} film acting nominees`,
    description: event.intro,
    url: pageUrl,
    numberOfItems: flatItems.length,
    itemListElement: flatItems.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: item.url,
    })),
  }

  const odysseyHub = hubBestPerformancesPath("the-odyssey-2026")

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }}
      />
      {flatItems.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
        />
      ) : null}
      <HomeLayout>
        <main className="min-h-screen bg-black text-white">
          <article className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-16">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-3">
              <Link href="/awards" className="hover:text-[#FFD700]">
                Awards
              </Link>
              <span className="text-white/30"> / </span>
              {event.shortName}
            </p>
            <h1
              className="text-3xl sm:text-5xl font-semibold tracking-tight mb-3"
              style={{ fontFamily: DISPLAY }}
            >
              {event.name}: acting nominees
            </h1>
            <p className="text-sm text-white/50 mb-6">
              Ceremony {formatDate(event.ceremonyDate)}
              {event.nominationsDate
                ? ` · Nominations announced ${formatDate(event.nominationsDate)}`
                : ""}
            </p>
            <p className="text-white/75 leading-relaxed mb-8 max-w-2xl">
              {event.intro}
            </p>

            <div className="mb-12 text-sm text-white/45 space-y-1">
              <p className="uppercase tracking-[0.15em] text-[10px] text-white/35 mb-2">
                Sources
              </p>
              {event.sources.map((s) => (
                <p key={s.url}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FFD700]/70 hover:text-[#FFD700] underline-offset-2 hover:underline"
                  >
                    {s.label}
                  </a>
                </p>
              ))}
            </div>

            {enrichedCategories.length === 0 ? (
              <div className="border border-white/10 rounded-sm p-6 text-white/60 text-sm leading-relaxed">
                Nominations are not published yet. This page will list official film
                acting nominees with citations after{" "}
                {event.nominationsDate
                  ? formatDate(event.nominationsDate)
                  : "the announcement"}
                . We do not show predictions or odds.
              </div>
            ) : (
              <div className="space-y-16">
                {enrichedCategories.map((cat) => (
                  <section key={cat.id} id={cat.id} className="scroll-mt-24">
                    <h2 className="text-xl sm:text-2xl font-semibold text-[#FFD700] mb-3">
                      {cat.name}
                    </h2>
                    <p className="text-sm text-white/55 mb-6 max-w-2xl leading-relaxed">
                      {cat.editorialIntro}
                    </p>
                    <ul className="divide-y divide-white/10 border-y border-white/10">
                      {cat.nominees.map((nom) => {
                        const headshot = nom.actorImageUrl ?? nom.moviePosterUrl
                        return (
                          <li
                            key={`${nom.actorName}-${nom.filmTitle}`}
                            className="py-4 flex gap-4 items-center"
                          >
                            <div className="relative h-[4.5rem] w-12 shrink-0 overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-white/10">
                              {headshot ? (
                                <FixedFillImage
                                  src={headshot}
                                  alt={nom.actorName}
                                  width={48}
                                  height={72}
                                />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-zinc-800 to-black text-[10px] font-semibold text-zinc-500">
                                  {portraitFallback(nom.actorName)}
                                </div>
                              )}
                            </div>
                            {nom.moviePosterUrl ? (
                              <div className="relative hidden sm:block h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-white/10">
                                <FixedFillImage
                                  src={nom.moviePosterUrl}
                                  alt={nom.filmTitle}
                                  width={40}
                                  height={56}
                                />
                              </div>
                            ) : null}
                            <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-base sm:text-lg font-medium text-white">
                                  {nom.actorPath ? (
                                    <Link
                                      href={nom.actorPath}
                                      className="hover:text-[#FFD700] transition-colors"
                                    >
                                      {nom.actorName}
                                    </Link>
                                  ) : (
                                    nom.actorName
                                  )}
                                  <span className="text-white/40 font-normal"> in </span>
                                  {nom.moviePath ? (
                                    <Link
                                      href={nom.moviePath}
                                      className="hover:text-[#FFD700] transition-colors"
                                    >
                                      {nom.filmTitle}
                                    </Link>
                                  ) : (
                                    <span className="text-white/80">{nom.filmTitle}</span>
                                  )}
                                </p>
                                <p className="text-sm text-white/45 mt-1">{nom.scoreLabel}</p>
                              </div>
                              {nom.ratePath ? (
                                <Link
                                  href={nom.ratePath}
                                  className="text-sm text-[#FFD700]/80 hover:text-[#FFD700] whitespace-nowrap"
                                >
                                  Rate this performance →
                                </Link>
                              ) : (
                                <span className="text-sm text-white/30 whitespace-nowrap">
                                  Catalog page pending
                                </span>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}

            <aside className="mt-16 pt-8 border-t border-white/10 text-sm text-white/50 space-y-3">
              <p>
                FAQ: Why do some nominees say “not enough signed-in ratings”? ActorRating
                only publishes community averages from signed-in accounts, and we wait
                until at least three raters have scored the performance so a single
                rating cannot look like consensus.
              </p>
              <p>
                FAQ: Are guest or anonymous scores shown here? No. Guest numbers never
                appear on awards hubs or in AggregateRating structured data.
              </p>
              {odysseyHub ? (
                <p>
                  Explore cast craft scores on{" "}
                  <Link href={odysseyHub} className="text-[#FFD700]/80 hover:text-[#FFD700]">
                    The Odyssey best performances hub
                  </Link>
                  .
                </p>
              ) : null}
              <p>
                <Link href="/awards" className="text-white/40 hover:text-[#FFD700]">
                  ← All awards hubs
                </Link>
              </p>
            </aside>
          </article>
        </main>
      </HomeLayout>
    </>
  )
}
