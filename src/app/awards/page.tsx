import type { Metadata } from "next"
import Link from "next/link"
import { HomeLayout } from "@/components/layout"
import { FixedFillImage, portraitFallback } from "@/components/media/FixedFillImage"
import { listAwardsEvents } from "@/lib/awards/awards-2027"
import { enrichAwardsNominees } from "@/lib/awards/load-nominee-scores"
import type { AwardsNominee } from "@/lib/awards/types"
import { prisma } from "@/lib/prisma"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import { pageSocial } from "@/lib/seo/social"

const DISPLAY =
  'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif'

export const revalidate = 3600

const BASE = (process.env.NEXT_PUBLIC_BASE_URL || "https://actorrating.com").replace(
  /\/$/,
  "",
)

const TITLE = "Awards 2027 acting nominees, rated by the audience | ActorRating"
const DESCRIPTION =
  "Golden Globes, Critics Choice, Actor Awards, and Oscars 2027 acting nominees with ActorRating community scores — only when enough signed-in ratings exist."
const URL = `${BASE}/awards`

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
}

function nomineeFaces(
  eventSlug: string,
  nominees: AwardsNominee[],
  mediaByKey: Map<string, { actorImageUrl: string | null; moviePosterUrl: string | null }>,
) {
  const seen = new Set<string>()
  const faces: Array<{ key: string; name: string; src: string | null }> = []
  for (const nominee of nominees) {
    const key = `${nominee.actorSlug ?? nominee.actorName}:${nominee.movieSlug ?? nominee.filmTitle}`
    if (seen.has(key)) continue
    seen.add(key)
    const media = mediaByKey.get(`${eventSlug}:${nominee.actorSlug}:${nominee.movieSlug}`)
    faces.push({
      key,
      name: nominee.actorName,
      src: media?.actorImageUrl ?? media?.moviePosterUrl ?? null,
    })
  }
  const withPhoto = faces.filter((face) => face.src)
  const withoutPhoto = faces.filter((face) => !face.src)
  return [...withPhoto, ...withoutPhoto].slice(0, 6)
}

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00.000Z`)
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

export default async function AwardsIndexPage() {
  const events = listAwardsEvents()
  const mediaByKey = new Map<string, { actorImageUrl: string | null; moviePosterUrl: string | null }>()
  try {
    for (const event of events) {
      const nominees = event.categories.flatMap((category) => category.nominees)
      if (nominees.length === 0) continue
      const enriched = await enrichAwardsNominees(prisma, nominees)
      for (const nominee of enriched) {
        mediaByKey.set(`${event.slug}:${nominee.actorSlug}:${nominee.movieSlug}`, {
          actorImageUrl: nominee.actorImageUrl,
          moviePosterUrl: nominee.moviePosterUrl,
        })
      }
    }
  } catch {
    /* portraits are optional; the hubs still render */
  }
  const crumbs = breadcrumbJsonLd(BASE, [
    { name: "Home", path: "/" },
    { name: "Awards", path: "/awards" },
  ])

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "ActorRating awards hubs 2027",
    url: URL,
    numberOfItems: events.length,
    itemListElement: events.map((event, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: event.shortName,
      url: `${BASE}/awards/${event.slug}`,
    })),
  }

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
      <HomeLayout>
        <main className="min-h-screen bg-black text-white">
          <article className="mx-auto max-w-5xl px-5 sm:px-8 py-12 sm:py-16">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-3">
              Awards season
            </p>
            <h1
              className="text-3xl sm:text-5xl font-semibold tracking-tight mb-4"
              style={{ fontFamily: DISPLAY }}
            >
              2027 acting nominees, rated by the audience
            </h1>
            <p className="text-white/70 leading-relaxed mb-12 max-w-2xl">
              Official film acting nominees with links into ActorRating performance
              pages. We show a community average only when a pair has at least three
              signed-in ratings — never guest numbers, never invented scores.
            </p>

            <ul className="grid gap-4 sm:grid-cols-2">
              {events.map((event) => {
                const nominees = event.categories.flatMap((category) => category.nominees)
                const populated = nominees.length
                const faces = nomineeFaces(event.slug, nominees, mediaByKey)
                return (
                  <li key={event.slug}>
                    <Link
                      href={`/awards/${event.slug}`}
                      className="group flex h-full flex-col rounded-md border border-white/[0.08] bg-[#101010] p-5 transition-colors hover:border-[#FFD700]/35"
                    >
                      <div className="mb-4 flex items-end gap-2">
                        {faces.length > 0 ? (
                          faces.map((face) => (
                            <div
                              key={face.key}
                              className="relative h-16 w-12 shrink-0 overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-white/10"
                            >
                              {face.src ? (
                                <FixedFillImage
                                  src={face.src}
                                  alt={face.name}
                                  width={48}
                                  height={64}
                                />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-zinc-800 to-black text-[10px] font-semibold text-zinc-500">
                                  {portraitFallback(face.name)}
                                </div>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="flex h-16 w-full items-center rounded-sm border border-dashed border-white/10 px-3 text-xs text-zinc-500">
                            Official list not published yet
                          </div>
                        )}
                      </div>
                      <h2
                        className="text-2xl font-semibold text-white group-hover:text-[#FFD700] transition-colors"
                        style={{ fontFamily: DISPLAY }}
                      >
                        {event.shortName}
                      </h2>
                      <p className="text-sm text-white/50 mt-1">
                        Ceremony {formatDate(event.ceremonyDate)}
                        {event.nominationsDate
                          ? ` · Nominations ${formatDate(event.nominationsDate)}`
                          : ""}
                      </p>
                      <p className="text-sm text-white/60 mt-3">
                        {populated > 0
                          ? `${populated} film acting nominees listed`
                          : "Nominations pending — hub ready for the official list"}
                      </p>
                    </Link>
                  </li>
                )
              })}
            </ul>

            <p className="mt-14 text-sm text-white/40">
              Prefer craft criteria over buzz? Read the{" "}
              <Link href="/methodology" className="text-[#FFD700]/80 hover:text-[#FFD700]">
                methodology
              </Link>{" "}
              or start with{" "}
              <Link
                href="/movies/the-odyssey-2026/best-performances"
                className="text-[#FFD700]/80 hover:text-[#FFD700]"
              >
                The Odyssey performance hub
              </Link>
              .
            </p>
          </article>
        </main>
      </HomeLayout>
    </>
  )
}
