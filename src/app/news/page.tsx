import type { Metadata } from "next";
import { connection } from "next/server";
import { HomeLayout } from "@/components/layout";
import { EditorialIndexGrid } from "@/components/editorial/EditorialIndexGrid";
import { loadAllNewsAsync } from "@/lib/editorial/load-editorial";
import { withEditorialCovers } from "@/lib/editorial/enrich-covers";

export const dynamic = "force-dynamic";

const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
  "https://actorrating.com";

export const metadata: Metadata = {
  title: "News",
  description:
    "ActorRating Journal — essays on craft, criteria, and building a scoreboard for acting.",
  alternates: { canonical: `${BASE_URL}/news` },
  openGraph: {
    title: "News — ActorRating",
    description:
      "ActorRating Journal — essays on craft, criteria, and building a scoreboard for acting.",
    url: `${BASE_URL}/news`,
    type: "website",
  },
};

export default async function NewsIndexPage() {
  await connection();
  const news = await withEditorialCovers(await loadAllNewsAsync());

  return (
    <HomeLayout>
      <div className="ar-index">
        <div className="ar-mast">
          <p className="ar-label">ActorRating journal</p>
          <h1>News</h1>
          <p>New releases, awards and updates from ActorRating.</p>
        </div>
        <EditorialIndexGrid items={news} variant="news" />
      </div>
    </HomeLayout>
  );
}
