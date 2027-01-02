"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Film, UserRound } from "lucide-react";
import { FixedFillImage } from "@/components/media/FixedFillImage";
import { getActorUrl, getMovieUrl } from "@/lib/slugHelper";

type Actor = {
  id: string;
  name: string;
  slug: string | null;
  imageUrl?: string | null;
};
type Movie = {
  id: string;
  title: string;
  slug: string | null;
  year: number;
  posterUrl?: string | null;
};
type Catalog = { actors: Actor[]; movies: Movie[] };
type SearchState = { key: string; data: Catalog; error: boolean };
const empty: Catalog = { actors: [], movies: [] };
const memo = new Map<string, { data: Catalog; time: number }>();

export function useCatalogSearch(value: string, preview = false) {
  const q = value.trim().replace(/\s+/g, " ");
  const key =
    q.length >= 2
      ? `/api/search?q=${encodeURIComponent(q)}${preview ? "&suggestions=true" : ""}`
      : "";
  const [state, setState] = useState<SearchState | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) {
      setState(null);
      return;
    }
    const hit = memo.get(key);
    if (hit && Date.now() - hit.time < 60000) {
      setState({ key, data: hit.data, error: false });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(key, { signal: controller.signal });
          if (!response.ok) throw Error();
          const data: Catalog = await response.json();
          if (controller.signal.aborted) return;
          if (!Array.isArray(data.actors) || !Array.isArray(data.movies))
            throw Error();
          if (memo.size >= 30) memo.delete(memo.keys().next().value!);
          memo.set(key, { time: Date.now(), data });
          setState({ key, data, error: false });
        } catch {
          if (!controller.signal.aborted)
            setState({ key, data: empty, error: true });
        }
      },
      preview ? 180 : 230,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, attempt, preview]);
  const current = state?.key === key ? state : null;
  return {
    ...(current?.data ?? empty),
    searching: !!key && !current,
    error: !!current?.error,
    retry: () => {
      setState(null);
      setAttempt((n) => n + 1);
    },
  };
}

export function CatalogMatches({
  query,
  close,
  hasMatches,
}: {
  query: string;
  close: () => void;
  hasMatches: boolean;
}) {
  const { actors, movies, error, searching, retry } = useCatalogSearch(
    query,
    true,
  );
  if (query.trim().length < 2) return null;
  if (searching)
    return (
      <p className="search-note" role="status">
        Searching the catalog…
      </p>
    );
  if (error)
    return (
      <p className="search-note" role="alert">
        Search is unavailable.{" "}
        <button className="link" onClick={retry}>
          Try again
        </button>
      </p>
    );
  const people = actors
    .slice(0, 4)
    .map((a) => ({
      href: getActorUrl(a),
      name: a.name,
      image: a.imageUrl,
      kind: "Actor",
    }));
  const films = movies
    .slice(0, 4)
    .map((m) => ({
      href: getMovieUrl(m),
      name: m.title,
      image: m.posterUrl,
      kind: "Film · " + m.year,
    }));
  const entries = [...people, ...films];
  if (!entries.length)
    return hasMatches ? null : (
      <p className="search-note" role="status">
        No matches yet. Try a surname or a shorter film title.
      </p>
    );
  const term = query.trim().toLowerCase();
  const rank = (label: string) => {
    const name = label.toLowerCase();
    return name === term
      ? 0
      : name.startsWith(term)
        ? 1
        : name.includes(term)
          ? 2
          : 3;
  };
  return (
    <div className="catalog-list">
      <p className="ar-label">Actors &amp; films</p>
      {entries
        .sort((a, b) => rank(a.name) - rank(b.name))
        .map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={close}
            prefetch={false}
          >
            <span className="catalog-thumb">
              {item.kind === "Actor" ? <UserRound /> : <Film />}
              {item.image && (
                <FixedFillImage
                  src={item.image}
                  width={44}
                  height={56}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.hidden = true;
                  }}
                />
              )}
            </span>
            <span className="info">
              <b>{item.name}</b>
              <small>{item.kind}</small>
            </span>
            <ArrowUpRight />
          </Link>
        ))}
    </div>
  );
}
