import type { Metadata } from "next"
import Link from "next/link"
import { HomeLayout } from "@/components/layout"
import { listAwardsEvents } from "@/lib/awards/awards-2027"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import { pageSocial } from "@/lib/seo/social"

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

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00.000Z`)
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

export default function AwardsIndexPage() {
  const events = listAwardsEvents()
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
          <article className="mx-auto max-w-3xl px-5 sm:px-8 py-16 sm:py-24">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-3">
              Awards season
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              2027 acting nominees, rated by the audience
            </h1>
            <p className="text-white/70 leading-relaxed mb-12 max-w-2xl">
              Official film acting nominees with links into ActorRating performance
              pages. We show a community average only when a pair has at least three
              signed-in ratings — never guest numbers, never invented scores.
            </p>

            <ul className="space-y-6">
              {events.map((event) => {
                const populated = event.categories.reduce(
                  (n, c) => n + c.nominees.length,
                  0,
                )
                return (
                  <li key={event.slug} className="border-t border-white/10 pt-6">
                    <Link
                      href={`/awards/${event.slug}`}
                      className="group block"
                    >
                      <h2 className="text-xl font-semibold text-white group-hover:text-[#FFD700] transition-colors">
                        {event.shortName}
                      </h2>
                      <p className="text-sm text-white/50 mt-1">
                        Ceremony {formatDate(event.ceremonyDate)}
                        {event.nominationsDate
                          ? ` · Nominations ${formatDate(event.nominationsDate)}`
                          : ""}
                      </p>
                      <p className="text-sm text-white/60 mt-2">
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
