import Link from "next/link";
import { ArrowUpRight, BookOpen, Newspaper } from "lucide-react";
import type { EditorialCard } from "@/lib/editorial/load-editorial";
import { EditorialIndexGrid } from "./EditorialIndexGrid";

export function HomeEditorialRails({
  stories,
  news,
}: {
  stories: EditorialCard[];
  news: EditorialCard[];
}) {
  if (!stories.length && !news.length) return null;
  return (
    <section className="ar-block ar-journal" aria-label="From the editors">
      {stories.length > 0 && (
        <div>
          <div className="ar-heading">
            <h2>
              <BookOpen aria-hidden />
              Stories
            </h2>
            <Link href="/stories">
              All stories <ArrowUpRight size={16} />
            </Link>
          </div>
          <EditorialIndexGrid items={stories} preview />
        </div>
      )}
      {news.length > 0 && (
        <div>
          <div className="ar-heading">
            <h2>
              <Newspaper aria-hidden />
              News
            </h2>
            <Link href="/news">
              All news <ArrowUpRight size={16} />
            </Link>
          </div>
          <EditorialIndexGrid items={news} variant="news" preview />
        </div>
      )}
    </section>
  );
}
