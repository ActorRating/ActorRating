import type { Metadata } from "next";
import { HomeLayout } from "@/components/layout";
import { EditorialIndexGrid } from "@/components/editorial/EditorialIndexGrid";
import { loadAllStoriesAsync } from "@/lib/editorial/load-editorial";
import { withEditorialCovers } from "@/lib/editorial/enrich-covers";
import { siteOgImageMeta } from "@/lib/seo/og-site-url";
import { TWITTER_CREATOR } from "@/lib/seo/social";
export const revalidate = 60;

const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
  "https://actorrating.com";
const STORIES_OG = siteOgImageMeta("stories", {}, "ActorRating Stories");

export const metadata: Metadata = {
  title: "Stories",
  description:
    "Punchy ActorRating editorial — scoreboards, cast carousels, and performances worth fighting about.",
  alternates: { canonical: `${BASE_URL}/stories` },
  openGraph: {
    title: "Stories — ActorRating",
    description:
      "Punchy ActorRating editorial — scoreboards, cast carousels, and performances worth fighting about.",
    url: `${BASE_URL}/stories`,
    type: "website",
    images: [STORIES_OG],
  },
  twitter: {
    card: "summary_large_image",
    creator: TWITTER_CREATOR,
    title: "Stories — ActorRating",
    description:
      "Punchy ActorRating editorial — scoreboards, cast carousels, and performances worth fighting about.",
    images: [STORIES_OG.url],
  },
};

export default async function StoriesIndexPage() {
  const stories = await withEditorialCovers(await loadAllStoriesAsync());

  return (
    <HomeLayout>
      <div className="ar-index">
        <div className="ar-mast">
          <p className="ar-label">ActorRating journal</p>
          <h1>Stories</h1>
          <p>Close reads of memorable roles and the choices behind them.</p>
        </div>
        <EditorialIndexGrid items={stories} variant="stories" />
      </div>
    </HomeLayout>
  );
}
