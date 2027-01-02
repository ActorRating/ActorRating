"use client";
import { useRef, useState, useEffect, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  UsersRound,
  Film,
  Sparkles,
  Crown,
  ArrowUpRight,
} from "lucide-react";
import { homeSelection } from "@/lib/home-featured-performance";
import Link from "next/link";
import { FixedFillImage } from "@/components/media/FixedFillImage";

import type { EnrichedPerformance } from "@/lib/performances-by-lookup";
import type { PerformanceTarget } from "@/lib/performances-page-targets";
import { upgradeActorImageRes } from "@/lib/tmdb";
import { getActorUrl, getMovieUrl, getRateUrl } from "@/lib/slugHelper";
import { createMovieSlug } from "@/lib/createSlug";

export type RailActor = {
  id: string;
  name: string;
  imageUrl?: string | null;
  slug?: string | null;
};

export function upgradePosterThumbRes(url?: string | null): string | null {
  if (!url) return null;
  return url
    .replace("/t/p/w92/", "/t/p/w342/")
    .replace("/t/p/w185/", "/t/p/w342/");
}

export function tmdbPoster(path?: string): string | null {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/w342${path}`;
}

function performanceKey(p: EnrichedPerformance): string | null {
  if (!p.actor?.name || !p.movie?.title) return null;
  return `${p.actor.name}:${p.movie.title}`;
}

function characterFallback(
  actor: string,
  movie: string,
  targets: PerformanceTarget[],
): string | null {
  return (
    targets.find((t) => t.actor === actor && t.movie === movie)?.character ??
    null
  );
}

function movieHrefFromStatic(item: PerformanceTarget): string {
  return getMovieUrl({
    id: createMovieSlug(item.movie, item.year),
    title: item.movie,
    year: item.year ?? 0,
    slug: createMovieSlug(item.movie, item.year),
  });
}

type CardProps = {
  href: string;
  poster: string | null;
  face?: string | null;
  actorName: string;
  characterName?: string | null;
  movieTitle?: string;
  priority?: boolean;
};
export function CleanPosterLink({
  href,
  poster,
  face,
  actorName,
  characterName,
  movieTitle,
  priority,
}: CardProps) {
  const [failed, setFailed] = useState(false);
  const art = homeSelection.find(
    (p) =>
      p.actor === actorName &&
      (movieTitle
        ? p.movie === movieTitle
        : poster === `/cinema/${p.image}.webp`),
  );
  const src =
    !failed && art && (!poster || poster.startsWith("/cinema/"))
      ? `/cinema/${art.image}.webp`
      : failed
        ? face
        : poster || face;
  return (
    <Link
      href={href}
      prefetch={false}
      className="ar-tile"
      title={[
        actorName,
        characterName && "as " + characterName,
        movieTitle && "· " + movieTitle,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="ar-art">
        <span aria-hidden>
          {actorName
            .split(" ")
            .map((w) => w[0])
            .slice(0, 2)
            .join("")}
        </span>
        {src && (
          <div
            style={
              { "--crop": art ? art.focus + "%" : "50%" } as React.CSSProperties
            }
          >
            <FixedFillImage
              src={src}
              width={200}
              height={300}
              alt=""
              priority={priority}
              className="object-cover"
              onError={(e) => {
                e.currentTarget.hidden = true;
                setFailed(true);
              }}
              key={src}
            />
          </div>
        )}
        <span className="ar-tile-link" aria-hidden>
          <ArrowUpRight size={17} />
        </span>
      </div>
      <strong>{actorName}</strong>
      {movieTitle && <small>{movieTitle}</small>}
    </Link>
  );
}
type RailProps = {
  title: string;
  subtitle?: string;
  priorityCount?: number;
  filters?: ReactNode;
};
function Shelf({
  title,
  subtitle,
  children,
  filters,
  faces = false,
}: RailProps & { children: ReactNode; faces?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const measure = () => setOverflow(el.scrollWidth > el.clientWidth + 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children]);
  function move(direction: number) {
    const el = ref.current!;
    const max = el.scrollWidth - el.clientWidth;
    const step =
      (el.children[1] as HTMLElement)?.offsetLeft -
        (el.children[0] as HTMLElement).offsetLeft || el.clientWidth;
    const next =
      el.scrollLeft +
      direction * step * Math.max(1, Math.floor(el.clientWidth / step));
    const left =
      direction > 0 && el.scrollLeft >= max - 2
        ? 0
        : direction < 0 && el.scrollLeft <= 2
          ? max
          : next;
    el.scrollTo({
      left,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const Icon = faces
    ? UsersRound
    : title.includes("Legendary")
      ? Crown
      : title.includes("Recent")
        ? Sparkles
        : title.includes("Popular")
          ? Film
          : Clapperboard;
  return (
    <section className="ar-block ar-shelf" aria-label={title}>
      <div className="ar-heading">
        <h2>
          <Icon aria-hidden />
          {title}
        </h2>
        {filters}
        {overflow && (
          <div className="ar-shelf-controls">
            {[-1, 1].map((dir) => (
              <button
                key={dir}
                className="ar-circle"
                type="button"
                aria-label={`${dir > 0 ? "Next" : "Previous"} ${title.toLowerCase()}`}
                onClick={() => move(dir)}
              >
                {dir > 0 ? <ChevronRight /> : <ChevronLeft />}
              </button>
            ))}
          </div>
        )}
      </div>
      {subtitle && <p>{subtitle}</p>}
      <div className={faces ? "ar-track ar-faces" : "ar-track"} ref={ref}>
        {children}
      </div>
    </section>
  );
}
export function StaticPosterRail({
  title,
  subtitle,
  items,
  priorityCount = 4,
  filters,
}: RailProps & { items: PerformanceTarget[] }) {
  return (
    <Shelf title={title} subtitle={subtitle} filters={filters}>
      {items.map((item, i) => (
        <CleanPosterLink
          key={item.actor + ":" + item.movie}
          href={movieHrefFromStatic(item)}
          poster={tmdbPoster(item.posterPath)}
          actorName={item.actor}
          characterName={item.character}
          movieTitle={item.movie}
          priority={i < priorityCount}
        />
      ))}
    </Shelf>
  );
}
export function PosterRail({
  title,
  subtitle,
  performances,
  characterTargets,
  priorityCount = 4,
  filters,
}: RailProps & {
  performances: EnrichedPerformance[];
  characterTargets: PerformanceTarget[];
}) {
  if (!performances.length) return null;
  return (
    <Shelf title={title} subtitle={subtitle} filters={filters}>
      {performances.map(({ actor, movie, character, actorId, movieId }, i) => (
        <CleanPosterLink
          key={actorId + ":" + movieId}
          href={getRateUrl(actor, movie)}
          poster={upgradePosterThumbRes(movie.posterUrl)}
          face={upgradeActorImageRes(actor.imageUrl)}
          actorName={actor.name}
          characterName={
            character?.trim() ||
            characterFallback(actor.name, movie.title, characterTargets)
          }
          movieTitle={movie.title}
          priority={i < priorityCount}
        />
      ))}
    </Shelf>
  );
}
export function orderByTargets(
  rows: EnrichedPerformance[],
  targets: Array<{ actor: string; movie: string }>,
): EnrichedPerformance[] {
  const map = new Map<string, EnrichedPerformance>();
  for (const p of rows) {
    const k = performanceKey(p);
    if (k) map.set(k, p);
  }
  return targets
    .map((t) => map.get(`${t.actor}:${t.movie}`))
    .filter((p): p is EnrichedPerformance => Boolean(p));
}

function actorThumbRes(url?: string | null): string | null {
  if (!url) return null;
  return url
    .replace("/t/p/w45/", "/t/p/w185/")
    .replace("/t/p/w92/", "/t/p/w185/");
}

export function ActorRail({
  title = "Familiar faces",
  subtitle,
  actors,
}: {
  title?: string;
  subtitle?: string;
  actors: RailActor[];
}) {
  if (!actors.length) return null;
  return (
    <Shelf title={title} subtitle={subtitle} faces>
      {actors.map((actor) => (
        <CleanPosterLink
          key={actor.id || actor.name}
          href={getActorUrl(actor)}
          poster={actorThumbRes(actor.imageUrl)}
          actorName={actor.name}
        />
      ))}
    </Shelf>
  );
}
