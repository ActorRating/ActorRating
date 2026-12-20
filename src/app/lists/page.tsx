import type { Metadata } from "next"
import { HomeLayout } from "@/components/layout"
import { InstantNavLink } from "@/components/ui/InstantNavLink"
import { FixedFillImage } from "@/components/media/FixedFillImage"
import { loadAllLists } from "@/lib/lists/load-lists"
import { loadListCoverImages } from "@/lib/lists/cover-images"
import { siteOgImageMeta } from "@/lib/seo/og-site-url"
import { TWITTER_CREATOR } from "@/lib/seo/social"
/** Anonymous HTML: short s-maxage; rating writes revalidate this path. */
export const revalidate = 60

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") || "https://actorrating.com"

const LISTS_OG = siteOgImageMeta("lists", {}, "ActorRating Lists")

export const metadata: Metadata = {
  title: "Lists",
  description:
    "Hand-authored performance listicles that dig into acting — with real links to ActorRating community scores.",
  alternates: { canonical: `${BASE_URL}/lists` },
  openGraph: {
    title: "Lists",
    description:
      "Hand-authored performance listicles that dig into acting — with real links to ActorRating community scores.",
    url: `${BASE_URL}/lists`,
    type: "website",
    images: [LISTS_OG],
  },
  twitter: {
    card: "summary_large_image",
    creator: TWITTER_CREATOR,
    title: "Lists",
    description:
      "Hand-authored performance listicles that dig into acting — with real links to ActorRating community scores.",
    images: [LISTS_OG.url],
  },
}

export default async function ListsIndexPage() {
  const lists = loadAllLists()

  let coverBySlug: Record<
    string,
    { actorImageUrl: string | null; moviePosterUrl: string | null }
  > = {}
  try {
    coverBySlug = await loadListCoverImages(
      lists.map((list) => ({ slug: list.slug, entry: list.entries[0] })),
    )
  } catch (err) {
    console.error("[lists] cover images unavailable", err)
  }

  return (
    <HomeLayout>
      <main className="min-h-screen bg-black text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <p
            className="text-[10px] font-bold tracking-[0.22em] uppercase mb-3"
            style={{ color: "#FFD700" }}
          >
            Curated
          </p>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight mb-4">Lists</h1>
          <p className="text-base sm:text-lg mb-14 leading-relaxed text-zinc-400 max-w-2xl">
            Hand-written comparisons and deep-dives that link into real ActorRating performance
            pages — not templated filmography dumps. Score the acting, not just the movie.
          </p>

          {lists.length === 0 ? (
            <p className="text-zinc-600">No lists published yet.</p>
          ) : (
            <ul className="space-y-0">
              {lists.map((list, index) => {
                const cover = coverBySlug[list.slug]
                const thumb = cover?.actorImageUrl ?? cover?.moviePosterUrl
                return (
                  <li key={list.slug} className="border-t border-white/[0.07]">
                    <InstantNavLink
                      href={`/lists/${list.slug}`}
                      prefetch={false}
                      className="group flex gap-5 sm:gap-7 py-7 sm:py-8 items-start transition-colors"
                    >
                      <div className="relative w-16 sm:w-20 aspect-[2/3] shrink-0 overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-white/10">
                        {thumb ? (
                          <FixedFillImage
                            src={thumb}
                            alt=""
                            width={80}
                            height={120}
                            priority={index === 0}
                            className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-zinc-800 to-zinc-950" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <h2 className="text-xl sm:text-2xl font-bold text-white mb-2 group-hover:text-[#FFD700] transition-colors leading-snug">
                          {list.title}
                        </h2>
                        <p className="text-sm leading-relaxed mb-3 text-zinc-400 line-clamp-2">
                          {list.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-wider text-zinc-600">
                          <time dateTime={list.publishedAt.toISOString()}>
                            {list.publishedAt.toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            })}
                          </time>
                          <span>·</span>
                          <span>{list.entries.length} performances</span>
                        </div>
                      </div>
                    </InstantNavLink>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </main>
    </HomeLayout>
  )
}
