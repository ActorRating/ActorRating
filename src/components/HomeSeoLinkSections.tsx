import Link from "next/link";
import { ArrowUpRight, ChartNoAxesColumn, Plus } from "lucide-react";
import {
  getTopRatedMovies,
  getTopRatedActors,
  getRecentlyRated,
} from "@/lib/home-seo-data";
import { getActorUrl, getMovieUrl, getRateUrl } from "@/lib/slugHelper";
import { isStaticProductionBuild } from "@/lib/is-static-build";

export const revalidate = 1800;

export default async function HomeSeoLinkSections() {
  if (isStaticProductionBuild()) return null;

  let topMovies: Awaited<ReturnType<typeof getTopRatedMovies>> = [];
  let topActors: Awaited<ReturnType<typeof getTopRatedActors>> = [];
  let recent: Awaited<ReturnType<typeof getRecentlyRated>> = [];
  try {
    [topMovies, topActors, recent] = await Promise.all([
      getTopRatedMovies(12),
      getTopRatedActors(12),
      getRecentlyRated(12),
    ]);
  } catch {
    /* DB unreachable (local dev without tunnel, Neon paused, etc.) — omit footer SEO lists */
    return null;
  }

  if (!topMovies.length && !topActors.length && !recent.length) {
    return null;
  }

  const groups = [
    {
      title: "Top rated actors",
      items: topActors.map((a) => ({
        href: getActorUrl(a),
        label: a.name,
        meta: "",
      })),
    },
    {
      title: "Top rated films",
      items: topMovies.map((m) => ({
        href:
          m.year != null
            ? getMovieUrl({ ...m, year: m.year })
            : `/movies/${m.slug ?? m.id}`,
        label: m.title,
        meta: m.year,
      })),
    },
    {
      title: "Recent ratings",
      items: recent.map(({ actor, movie }) => ({
        href:
          movie.year != null
            ? getRateUrl(actor, { ...movie, year: movie.year })
            : `/rate/${movie.slug ?? movie.id}/${actor.slug ?? actor.id}`,
        label: actor.name,
        meta: movie.title,
      })),
    },
  ];
  return (
    <section className="ar-block" aria-label="Community charts">
      <div className="ar-heading">
        <h2>
          <ChartNoAxesColumn aria-hidden />
          Community charts
        </h2>
        <Link href="/discover#discover-top-rated-heading">
          Top rated <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="ar-charts">
        {groups.map(({ title, items }) => {
          if (!items.length) return null;
          const rows = items.map(({ label, meta, href }, i) => (
            <li key={href}>
              <Link href={href} prefetch={false}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <strong>{label}</strong>
                {meta && <small>{meta}</small>}
              </Link>
            </li>
          ));
          return (
            <div key={title}>
              <h3>{title}</h3>
              <ol>{rows.slice(0, 5)}</ol>
              {rows.length > 5 && (
                <details>
                  <summary>
                    More <Plus size={15} />
                  </summary>
                  <ol start={6}>{rows.slice(5)}</ol>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
