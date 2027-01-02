import { Plus, Star, Trophy, Library } from "lucide-react";
import Link from "next/link";
import {
  getTopRatedPerformancesBySignedIn,
  type TopRatedPerformanceLink,
} from "@/lib/top-rated-community";
import { isStaticProductionBuild } from "@/lib/is-static-build";
import { prisma } from "@/lib/prisma";
import { loadAllStoriesAsync } from "@/lib/editorial/load-editorial";
import { loadAllLists } from "@/lib/lists/load-lists";
import {
  enabledHubLinksWithoutDb,
  featuredListLinksFrom,
  latestStoryLinksFrom,
  loadEnabledHubLinks,
  rankedListLinksFrom,
} from "@/lib/home-strong-pages";

/** Discover: longer top-rated list. Throws on DB failure (caller must not swallow). */
export async function DiscoverTopRatedPerformancesSection() {
  const rows = isStaticProductionBuild()
    ? []
    : await getTopRatedPerformancesBySignedIn({
        limit: 24,
        indexableOnly: true,
      });
  return (
    <section
      className="ar-block ar-ranking"
      aria-labelledby="discover-top-rated-heading"
    >
      <div className="ar-heading">
        <h2 id="discover-top-rated-heading">
          <Trophy aria-hidden />
          Top rated performances
        </h2>
        <Link href="/methodology">How scoring works</Link>
      </div>
      {rows.length ? (
        <ol>
          {rows.map((row: TopRatedPerformanceLink, i) => (
            <li key={row.actorId + ":" + row.movieId}>
              <Link prefetch={false} href={row.href}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{row.actorName}</strong>
                  <small>
                    {row.character && row.character + " · "}
                    {row.movieTitle} ({row.movieYear})
                  </small>
                </div>
                {row.avgScore10 != null && row.signedInCount > 0 && (
                  <div>
                    <b>
                      <Star size={15} fill="currentColor" />
                      {Number(row.avgScore10).toFixed(1)}
                    </b>
                    <small>
                      {row.signedInCount} signed-in rating
                      {row.signedInCount !== 1 && "s"}
                    </small>
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p>Rankings appear as performances collect community ratings.</p>
      )}
    </section>
  );
}

/**
 * Homepage SSR strong-page links: every enabled hub, 6 featured lists, 3 latest stories.
 * Hubs come from the same allowlist the hub routes use (data-driven enablement elsewhere).
 */
export async function HomeTopRatedLinksSection() {
  if (isStaticProductionBuild()) return null;

  // Hubs from DB-driven enablement (∪ override); same source as hub routes / llms.txt.
  let hubs: Awaited<ReturnType<typeof loadEnabledHubLinks>> = [];
  try {
    hubs = await loadEnabledHubLinks(prisma);
  } catch {
    hubs = enabledHubLinksWithoutDb();
  }
  if (hubs.length === 0) {
    hubs = enabledHubLinksWithoutDb();
  }

  const allLists = loadAllLists();
  const rankedLists = rankedListLinksFrom(allLists);
  const lists = featuredListLinksFrom(allLists);
  const stories = latestStoryLinksFrom(await loadAllStoriesAsync());

  if (!hubs.length && !rankedLists.length && !lists.length && !stories.length) {
    return null;
  }

  const groups = [
    {
      title: "Top-rated performances",
      items: hubs,
      href: "/discover#discover-top-rated-heading",
    },
    { title: "Ranked lists", items: rankedLists, href: "/lists" },
    { title: "More collections", items: lists, href: "/lists" },
    { title: "Latest stories", items: stories, href: "/stories" },
  ];
  return (
    <section
      className="ar-block ar-directory"
      aria-label="Performance directory"
    >
      <div className="ar-heading">
        <h2>
          <Library aria-hidden />
          Explore the archive
        </h2>
      </div>
      {groups.map(
        ({ title, items, href }) =>
          items.length > 0 && (
            <details key={title}>
              <summary>
                {title}
                <Plus size={21} />
              </summary>
              <ul>
                {items.map(({ href, label }) => (
                  <li key={href}>
                    <Link prefetch={false} href={href}>
                      {label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href={href}>View all →</Link>
                </li>
              </ul>
            </details>
          ),
      )}
    </section>
  );
}
