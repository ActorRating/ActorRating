import "@/components/cinema/lists.css";
import { ArrowLeft, ArrowUpRight, ChevronDown, Star } from "lucide-react";
import { parseMovieSlug } from "@/lib/createSlug";
import { listInfo } from "@/components/cinema/list-art";
import { TWITTER_CREATOR } from "@/lib/seo/social";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HomeLayout } from "@/components/layout";
import { FixedFillImage } from "@/components/media/FixedFillImage";
import {
  loadListBySlug,
  loadAllLists,
  renderMarkdownToHtml,
} from "@/lib/lists/load-lists";
import { enrichListEntries } from "@/lib/lists/enrich-entries";
import { assignListRanks } from "@/lib/lists/rank-entries";
import { computeRelatedLists } from "@/lib/lists/related-lists";
import { RatePerformanceCTA } from "@/components/rating/RatePerformanceCTA";
import { siteOgImageMeta } from "@/lib/seo/og-site-url";
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld";
/** On-demand ISR (empty params) so anonymous HTML can carry short s-maxage. */
export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
  "https://actorrating.com";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const list = loadListBySlug(slug);
  if (!list) {
    return { title: "List Not Found", robots: { index: false, follow: true } };
  }
  const url = `${BASE_URL}/lists/${list.slug}`;
  const ogImage = siteOgImageMeta("list", { slug: list.slug }, list.title);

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
      card: "summary_large_image",
      creator: TWITTER_CREATOR,
      title: list.title,
      description: list.description,
      images: [ogImage.url],
    },
  };
}

export default async function ListPage({ params }: Props) {
  const { slug } = await params;
  const list = loadListBySlug(slug);
  if (!list) notFound();

  let enriched;
  try {
    enriched = await enrichListEntries(list.entries, list.slug);
  } catch (err) {
    console.error(
      `[lists:${list.slug}] Failed to enrich entries from DB:`,
      err,
    );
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
    }));
  }
  const display = assignListRanks(
    enriched.map((entry, index) => ({
      ...entry,
      commentary: list.entryMarkdown[index] ?? "",
    })),
    list.rankMinRatings,
  );
  const introHtml = renderMarkdownToHtml(list.introMarkdown);
  const pageUrl = `${BASE_URL}/lists/${list.slug}`;

  const jsonLdItems = display
    .filter(({ entry }) => entry.exists)
    .map(({ entry }, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: `${entry.actorName} in ${entry.movieTitle}`,
      url: `${BASE_URL}${entry.ratePath}`,
    }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: list.title,
    description: list.description,
    url: pageUrl,
    numberOfItems: jsonLdItems.length,
    itemListElement: jsonLdItems,
  };

  const crumbs = breadcrumbJsonLd(BASE_URL, [
    { name: "Home", path: "/" },
    { name: "Lists", path: "/lists" },
    { name: list.title, path: `/lists/${list.slug}` },
  ]);

  const info = listInfo(list);
  const cover =
    info.art ||
    enriched.find((e) => e.actorImageUrl)?.actorImageUrl ||
    enriched.find((e) => e.moviePosterUrl)?.moviePosterUrl;
  const solo = new Set(list.entries.map((e) => e.actorSlug)).size === 1;
  const actors = Array.from(
    new Map(
      enriched.filter((e) => e.exists).map((e) => [e.actorSlug, e]),
    ).values(),
  );
  const guide = "how-to-rate-an-acting-performance";
  const related = computeRelatedLists(list, loadAllLists(), {
    maxCount: 3,
    excludeSlugs: list.slug === guide ? [] : [guide],
  });
  const dated = list.publishedAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const hasThreshold =
    list.rankMinRatings &&
    display.some(({ entry }) => entry.communityRatingCount > 0);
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
        <article className="ar-collection ar-edition">
          <header className="ar-marquee">
            {cover && (
              <div className="ar-marquee-art">
                <FixedFillImage
                  src={cover}
                  alt=""
                  width={1280}
                  height={720}
                  priority
                  className="object-cover object-[50%_33%]"
                />
              </div>
            )}
            <div className="ar-marquee-copy">
              <Link className="ar-label" href="/lists">
                <ArrowLeft size={16} aria-hidden />
                All lists
              </Link>
              <h1>{info.title}</h1>
              <div className="ar-edition-meta">
                <a href="#performances">
                  {display.length}{" "}
                  {display.length === 1 ? "performance" : "performances"}{" "}
                  <ChevronDown aria-hidden size={15} />
                </a>
                <time dateTime={list.publishedAt.toISOString()}>{dated}</time>
              </div>
            </div>
          </header>
          <div className="ar-edition-layout">
            <div>
              {introHtml && (
                <details open={list.slug === guide} className="ar-essay">
                  <summary>
                    {list.slug === guide ? "Rating guide" : "About this list"}
                    <ChevronDown size={18} aria-hidden />
                  </summary>
                  <div
                    className="ar-critique"
                    dangerouslySetInnerHTML={{ __html: introHtml }}
                  />
                </details>
              )}
              <section id="performances" className="ar-roles">
                <div className="ar-roles-heading">
                  <h2>Performances</h2>
                  {solo && actors[0] ? (
                    <Link prefetch={false} href={actors[0].actorPath}>
                      {actors[0].actorName}{" "}
                      <ArrowUpRight aria-hidden size={16} />
                    </Link>
                  ) : (
                    <span>Community scores</span>
                  )}
                </div>
                {hasThreshold ? (
                  <p className="ar-minimum">
                    Ranked by average score after {list.rankMinRatings}{" "}
                    signed-in ratings. Other performances appear below.
                  </p>
                ) : null}
                <ol>
                  {display.map(({ entry, rank }, index) => {
                    const html = renderMarkdownToHtml(entry.commentary);
                    const fallback = parseMovieSlug(entry.movieSlug);
                    const actor = entry.exists
                      ? entry.actorName
                      : parseMovieSlug(entry.actorSlug).title;
                    const movie = entry.exists
                      ? entry.movieTitle
                      : fallback.title;
                    const year = entry.movieYear ?? fallback.year;
                    const picture = solo
                      ? entry.moviePosterUrl
                      : entry.actorImageUrl || entry.moviePosterUrl;
                    const moviePath =
                      entry.hubPath || `/movies/${entry.movieSlug}`;
                    const filmLink = entry.exists ? (
                      <Link prefetch={false} href={moviePath}>
                        {movie}
                      </Link>
                    ) : (
                      movie
                    );
                    const actorLink = entry.exists ? (
                      <Link prefetch={false} href={entry.actorPath}>
                        {actor}
                      </Link>
                    ) : (
                      actor
                    );
                    const count = entry.communityRatingCount;
                    return (
                      <li key={`${entry.movieSlug}:${entry.actorSlug}`}>
                        <div className="ar-role-row">
                          <span
                            className="ar-ordinal"
                            aria-label={rank === null ? "Unranked" : undefined}
                          >
                            {rank === null
                              ? "–"
                              : String(rank).padStart(2, "0")}
                          </span>
                          {picture ? (
                            <div className="ar-mini-poster">
                              <FixedFillImage
                                src={picture}
                                alt=""
                                width={86}
                                height={129}
                                priority={index === 0}
                              />
                            </div>
                          ) : null}
                          <div className="ar-role-info">
                            <h3>{solo ? filmLink : actorLink}</h3>
                            <div>
                              {!solo && filmLink}
                              {!solo && year ? " · " : ""}
                              {year}
                              {entry.movieCriticAggregate != null && (
                                <span className="ar-film-score">
                                  {" "}
                                  · Film {entry.movieCriticAggregate.toFixed(1)}
                                  /10
                                </span>
                              )}
                            </div>
                          </div>
                          {entry.exists && (
                            <div className="ar-role-score">
                              {entry.communityAvg10 != null && count > 0 ? (
                                <>
                                  <strong>
                                    <Star
                                      aria-hidden
                                      size={16}
                                      fill="currentColor"
                                    />
                                    {entry.communityAvg10.toFixed(1)}
                                    <small>/10</small>
                                  </strong>
                                  <span>
                                    {count} {count === 1 ? "rating" : "ratings"}
                                  </span>
                                </>
                              ) : (
                                <span>Unrated</span>
                              )}
                            </div>
                          )}
                          {entry.exists && (
                            <RatePerformanceCTA
                              rateUrl={entry.ratePath}
                              variant="compact"
                              performanceId={`${entry.movieSlug}:${entry.actorSlug}`}
                              className="ar-role-cta"
                            />
                          )}
                        </div>
                        {html && (
                          <details className="ar-role-notes">
                            <summary>
                              Read the notes{" "}
                              <ChevronDown size={15} aria-hidden />
                            </summary>
                            <div
                              className="ar-critique"
                              dangerouslySetInnerHTML={{ __html: html }}
                            />
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>
              <Link className="ar-outline" href="/lists">
                <ArrowLeft size={16} aria-hidden /> All lists
              </Link>
            </div>
            <aside className="ar-edition-side">
              {related.length > 0 && (
                <>
                  <h2>More lists</h2>
                  {related.map((item) => {
                    const next = listInfo(item);
                    return (
                      <Link
                        key={item.slug}
                        prefetch={false}
                        href={`/lists/${item.slug}`}
                        className="ar-more-list"
                      >
                        {next.art && (
                          <span>
                            <FixedFillImage
                              src={next.art}
                              alt=""
                              width={116}
                              height={78}
                              className="object-cover object-[50%_35%]"
                            />
                          </span>
                        )}
                        {next.title}
                        <ArrowUpRight size={16} aria-hidden />
                      </Link>
                    );
                  })}
                </>
              )}
              <div className="ar-edition-links">
                <Link href="/methodology">
                  How scores work <ArrowUpRight size={16} aria-hidden />
                </Link>
                {list.slug !== guide && (
                  <Link prefetch={false} href={`/lists/${guide}`}>
                    How to rate a performance{" "}
                    <ArrowUpRight size={16} aria-hidden />
                  </Link>
                )}
              </div>
              {!solo && actors.length > 0 && (
                <details className="ar-cast">
                  <summary>
                    Actors in this list <ChevronDown size={16} aria-hidden />
                  </summary>
                  {actors.map((e) => (
                    <Link key={e.actorSlug} prefetch={false} href={e.actorPath}>
                      {e.actorName}
                    </Link>
                  ))}
                </details>
              )}
            </aside>
          </div>
        </article>
      </HomeLayout>
    </>
  );
}
