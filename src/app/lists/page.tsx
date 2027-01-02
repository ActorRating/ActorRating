import type { Metadata } from "next";
import { ListLibrary } from "@/components/cinema/ListLibrary";
import "@/components/cinema/lists.css";
import { listArt, listInfo } from "@/components/cinema/list-art";
import { HomeLayout } from "@/components/layout";
import { loadAllLists } from "@/lib/lists/load-lists";
import { loadListCoverImages } from "@/lib/lists/cover-images";
import { siteOgImageMeta } from "@/lib/seo/og-site-url";
import { TWITTER_CREATOR } from "@/lib/seo/social";
/** Anonymous HTML: short s-maxage; rating writes revalidate this path. */
export const revalidate = 60;

const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
  "https://actorrating.com";

const LISTS_OG = siteOgImageMeta("lists", {}, "ActorRating Lists");

export const metadata: Metadata = {
  title: "Lists",
  description:
    "Explore actor rankings, screen rivalries and standout performances. Read our picks and rate each role.",
  alternates: { canonical: `${BASE_URL}/lists` },
  openGraph: {
    title: "Lists",
    description:
      "Explore actor rankings, screen rivalries and standout performances. Read our picks and rate each role.",
    url: `${BASE_URL}/lists`,
    type: "website",
    images: [LISTS_OG],
  },
  twitter: {
    card: "summary_large_image",
    creator: TWITTER_CREATOR,
    title: "Lists",
    description:
      "Explore actor rankings, screen rivalries and standout performances. Read our picks and rate each role.",
    images: [LISTS_OG.url],
  },
};

export default async function ListsIndexPage() {
  const lists = loadAllLists();

  let coverBySlug: Record<
    string,
    { actorImageUrl: string | null; moviePosterUrl: string | null }
  > = {};
  try {
    coverBySlug = await loadListCoverImages(
      lists
        .filter((list) => !listArt(list.slug))
        .map((list) => ({ slug: list.slug, entry: list.entries[0] })),
    );
  } catch (err) {
    console.error("[lists] cover images unavailable", err);
  }

  const cards = lists.map((list) => {
    const { art, title, group } = listInfo(list);
    const cover = coverBySlug[list.slug];
    return {
      slug: list.slug,
      title,
      group,
      art: art || cover?.actorImageUrl || cover?.moviePosterUrl || null,
      count: list.entries.length,
      keywords: [
        list.title,
        ...new Set(
          list.entries.flatMap((entry) => [entry.actorSlug, entry.movieSlug]),
        ),
      ].join(" "),
    };
  });
  return (
    <HomeLayout>
      <ListLibrary cards={cards} />
    </HomeLayout>
  );
}
