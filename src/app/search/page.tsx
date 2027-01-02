"use client";

/**
 * Search — query → results, same visual language as Discover.
 */

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { homePerformances } from "@/lib/home-featured-performance";
import { CleanPosterLink } from "@/components/poster/PosterRails";
import { Film, UsersRound } from "lucide-react";
import { useUser } from "@/components/providers/SessionProvider";
import { SignedInLayout, HomeLayout } from "@/components/layout";
import { useCatalogSearch } from "@/components/cinema/CatalogSearch";
import { Search } from "lucide-react";
import { BouncingBallsLoader } from "@/components/ui/BouncingBallsLoader";
import { getActorUrl, getMovieUrl } from "@/lib/slugHelper";
import { trackSearchUsed } from "@/lib/analytics";

function ResultSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="ar-block">
      <div className="ar-heading">
        <h2>
          {title === "Actors" ? <UsersRound /> : <Film />}
          {title}
        </h2>
      </div>
      <div className="ar-results">{children}</div>
    </section>
  );
}

function SearchPageContent() {
  const searchParams = useSearchParams();
  const user = useUser();

  const initial = searchParams?.get("q")?.trim() || "";
  const [value, setValue] = useState(initial);
  const [filter, setFilter] = useState("All");
  const query = value.trim();
  useEffect(() => {
    setValue(initial);
    setFilter("All");
  }, [initial]);
  const { actors, movies, error, searching, retry } = useCatalogSearch(query);
  const total = actors.length + movies.length;
  useEffect(() => {
    if (
      initial &&
      initial === query &&
      !searching &&
      !error &&
      query.length >= 2
    )
      trackSearchUsed({
        query,
        surface: "search_results",
        result_count: total,
      });
  }, [initial, query, searching, error, total]);
  const Layout = user ? SignedInLayout : HomeLayout;
  const body = (
    <div className="ar-browse">
      <header className="ar-mast ar-find ar-search">
        <p className="ar-label">Search</p>
        <h1>Find actors &amp; films</h1>
        <form
          className="ar-search-box ar-live-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (query.length < 2) return;
            window.history.pushState(
              null,
              "",
              "/search?q=" + encodeURIComponent(query),
            );
            trackSearchUsed({ query, surface: "search_page" });
          }}
        >
          <input
            type="search"
            name="q"
            maxLength={100}
            aria-label="Search actors and films"
            placeholder="Search actors and films…"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setFilter("All");
            }}
            autoFocus
            autoComplete="off"
          />
          <button type="submit" aria-label="Search" disabled={query.length < 2}>
            <Search size={20} />
          </button>
        </form>
      </header>
      {query ? (
        <div className="ar-search-results">
          {query.length < 2 ? (
            <p className="ar-search-status">Type at least two characters.</p>
          ) : searching ? (
            <p className="ar-search-status" role="status">
              Searching…
            </p>
          ) : error ? (
            <div className="ar-search-status" role="alert">
              Unable to load results.{" "}
              <button className="ar-outline" onClick={retry}>
                Retry
              </button>
            </div>
          ) : !total ? (
            <p className="ar-search-status">
              No matches for “{query}”. Try part of a name or title.
            </p>
          ) : (
            <>
              <div
                className="ar-query-filter"
                role="group"
                aria-label="Search results"
              >
                {["All", "Actors", "Films"].map((name, i) => (
                  <button
                    key={name}
                    disabled={![total, actors.length, movies.length][i]}
                    aria-pressed={filter === name}
                    onClick={() => setFilter(name)}
                  >
                    {name}{" "}
                    <span>{[total, actors.length, movies.length][i]}</span>
                  </button>
                ))}
              </div>
              {filter !== "Films" && !!actors.length && (
                <ResultSection title="Actors">
                  {actors.map((actor, i) => (
                    <CleanPosterLink
                      key={actor.id}
                      actorName={actor.name}
                      poster={actor.imageUrl ?? null}
                      href={getActorUrl(actor)}
                      priority={i < 3}
                    />
                  ))}
                </ResultSection>
              )}
              {filter !== "Actors" && !!movies.length && (
                <ResultSection title="Films">
                  {movies.map((movie, i) => (
                    <CleanPosterLink
                      key={movie.id}
                      actorName={movie.title}
                      movieTitle={String(movie.year)}
                      poster={movie.posterUrl ?? null}
                      href={getMovieUrl(movie)}
                      priority={i < 3 && (!actors.length || filter === "Films")}
                    />
                  ))}
                </ResultSection>
              )}
            </>
          )}
        </div>
      ) : (
        <ResultSection title="Try a performance">
          {homePerformances([])
            .slice(0, 7)
            .map((role) => (
              <CleanPosterLink
                key={role.image}
                href={role.href}
                actorName={role.actor}
                movieTitle={role.movie}
                poster={"/cinema/" + role.image + ".webp"}
              />
            ))}
        </ResultSection>
      )}
    </div>
  );

  return <Layout>{body}</Layout>;
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex items-center justify-center">
          <BouncingBallsLoader size="lg" color="#FFD700" />
        </div>
      }
    >
      <SearchPageContent />
    </Suspense>
  );
}
