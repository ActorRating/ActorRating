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
import { SearchBar } from "@/components/SearchBar";
import { BouncingBallsLoader } from "@/components/ui/BouncingBallsLoader";
import { getActorUrl, getMovieUrl } from "@/lib/slugHelper";
import { trackSearchUsed } from "@/lib/analytics";

interface SearchResult {
  id: string;
  name?: string;
  title?: string;
  imageUrl?: string | null;
  posterUrl?: string | null;
  slug?: string | null;
  year?: number;
  type: "actor" | "movie";
}

function upgradeThumb(url?: string | null): string | null {
  if (!url) return null;
  return url
    .replace("/t/p/w45/", "/t/p/w185/")
    .replace("/t/p/w92/", "/t/p/w185/")
    .replace("/t/p/w185/", "/t/p/w342/");
}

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
  const query = searchParams?.get("q") || "";

  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (query) {
      performSearch(query);
    } else {
      setSearchResults([]);
      setSearching(false);
    }
  }, [query]);

  const performSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(searchQuery)}`,
      );
      if (response.ok) {
        const data = await response.json();
        const actors = (data.actors || []).map((actor: SearchResult) => ({
          ...actor,
          name: actor.name,
          type: "actor" as const,
        }));
        const movies = (data.movies || []).map((movie: SearchResult) => ({
          ...movie,
          title: movie.title,
          type: "movie" as const,
        }));
        setSearchResults([...actors, ...movies]);
        trackSearchUsed({
          query: searchQuery.trim(),
          surface: "search_results",
          result_count: actors.length + movies.length,
        });
      }
    } catch (error) {
      console.error("Search failed:", error);
    } finally {
      setSearching(false);
    }
  };

  const actors = searchResults.filter((r) => r.type === "actor");
  const movies = searchResults.filter((r) => r.type === "movie");
  const Layout = user ? SignedInLayout : HomeLayout;

  const body = (
    <div className="ar-browse">
      <header className="ar-mast ar-find ar-search">
        <p className="ar-label">Search</p>
        <h1>Find actors &amp; films</h1>
        <div className="ar-search-box">
          <SearchBar
            placeholder="Search actors and films…"
            showClear
            showSuggestions={false}
            autoFocus
            disableAutoScrollOnFocus
            initialValue={query}
            analyticsSurface="search_page"
            className="w-full [&_input]:bg-transparent [&_input]:border-0 [&_input]:text-white [&_input]:placeholder:text-[#71717a] [&_input]:focus:ring-0 [&_input]:focus:outline-none [&_input]:py-4 [&_input]:text-base sm:[&_input]:text-lg [&_input]:min-h-[52px]"
          />
        </div>
      </header>

      {query ? (
        <div className="ar-search-results">
          <div className="w-full">
            {searching ? (
              <div className="flex justify-center py-16">
                <BouncingBallsLoader
                  size="md"
                  color="#FFD700"
                  showText={false}
                />
              </div>
            ) : searchResults.length === 0 ? (
              <p className="text-center text-zinc-500 text-[15px] py-16">
                No results for &ldquo;{query}&rdquo;
              </p>
            ) : (
              <>
                {actors.length > 0 ? (
                  <ResultSection title="Actors">
                    {actors.map((result) => (
                      <CleanPosterLink
                        key={result.id}
                        actorName={result.name || "Actor"}
                        poster={upgradeThumb(result.imageUrl)}
                        href={getActorUrl({
                          id: result.id,
                          name: result.name || "",
                          slug: result.slug || null,
                        })}
                      />
                    ))}
                  </ResultSection>
                ) : null}

                {movies.length > 0 ? (
                  <ResultSection title="Films">
                    {movies.map((result) => (
                      <CleanPosterLink
                        key={result.id}
                        actorName={result.title || "Film"}
                        movieTitle={
                          result.year ? String(result.year) : undefined
                        }
                        poster={upgradeThumb(result.posterUrl)}
                        href={getMovieUrl({
                          id: result.id,
                          title: result.title || "",
                          year: result.year || 0,
                          slug: result.slug || null,
                        })}
                      />
                    ))}
                  </ResultSection>
                ) : null}
              </>
            )}
          </div>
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
