"use client";

/**
 * Discover — search + browse hub (same poster-rail language as the landing).
 */

import { useEffect, useState } from "react";
import { HomeLayout } from "@/components/layout";
import { SignedInLayout } from "@/components/layout/SignedInLayout";
import { useUser } from "@/components/providers/SessionProvider";
import { SearchBar } from "@/components/SearchBar";
import { LastRatedStrip } from "@/components/LastRatedStrip";
import {
  PosterRail,
  StaticPosterRail,
  ActorRail,
  type RailActor,
} from "@/components/poster/PosterRails";
import type { EnrichedPerformance } from "@/lib/performances-by-lookup";
import {
  LEGENDARY_PERFORMANCE_TARGETS,
  POPULAR_RIGHT_NOW_CHARACTER_TARGETS,
  RECENT_FAVORITES_POOL,
  popularRightNowTargets,
  recentFavoritesTargets,
  utcDateKey,
  DAILY_RAIL_COUNT,
} from "@/lib/performances-page-targets";
import { familiarFacesFallbackActors } from "@/lib/familiar-faces-fallback";

const CACHE_KEY = "performances-page-data";
const ACTORS_CACHE_KEY = "discover-familiar-faces";
const CACHE_TTL_MS = 5 * 60 * 1000;
const FALLBACK_ACTORS = familiarFacesFallbackActors();
const LANDING_RAILS_MIN = Math.max(6, DAILY_RAIL_COUNT - 2);

interface DiscoverPageClientProps {
  children?: React.ReactNode;
  initialPopular?: EnrichedPerformance[];
  initialLegendary?: EnrichedPerformance[];
  initialRecent?: EnrichedPerformance[];
  initialActors?: RailActor[];
}

export function DiscoverPageClient({
  children,
  initialPopular = [],
  initialLegendary = [],
  initialRecent = [],
  initialActors = [],
}: DiscoverPageClientProps) {
  const user = useUser();
  const hasInitial =
    initialPopular.length > 0 ||
    initialLegendary.length > 0 ||
    initialRecent.length > 0;

  const [popular, setPopular] = useState<EnrichedPerformance[]>(initialPopular);
  const [legendary, setLegendary] =
    useState<EnrichedPerformance[]>(initialLegendary);
  const [recent, setRecent] = useState<EnrichedPerformance[]>(initialRecent);
  const [actors, setActors] = useState<RailActor[]>(
    initialActors.length > 0 ? initialActors : FALLBACK_ACTORS,
  );

  useEffect(() => {
    if (hasInitial) {
      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            data: {
              popular: initialPopular,
              legendary: initialLegendary,
              recent: initialRecent,
            },
            dateKey: utcDateKey(),
            timestamp: Date.now(),
          }),
        );
      } catch {
        /* ignore */
      }
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            const { data, timestamp, dateKey } = parsed;
            if (
              dateKey === utcDateKey() &&
              Date.now() - timestamp < CACHE_TTL_MS &&
              !cancelled
            ) {
              if (data.popular || data.legendary) {
                setPopular(data.popular ?? []);
                setLegendary(data.legendary ?? data.iconic ?? []);
                setRecent(data.recent ?? []);
                return;
              }
            }
          } catch {
            /* invalid cache */
          }
        }

        const res = await fetch("/api/performances/landing-rails", {
          cache: "force-cache",
        });
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const nextPopular = (json.popular as EnrichedPerformance[]) ?? [];
        const nextLegendary = (json.legendary as EnrichedPerformance[]) ?? [];
        const nextRecent = (json.recent as EnrichedPerformance[]) ?? [];
        if (cancelled) return;
        if (nextPopular.length) setPopular(nextPopular);
        if (nextLegendary.length) setLegendary(nextLegendary);
        if (nextRecent.length) setRecent(nextRecent);
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            data: {
              popular: nextPopular,
              legendary: nextLegendary,
              recent: nextRecent,
            },
            dateKey: json.dateKey ?? utcDateKey(),
            timestamp: Date.now(),
          }),
        );
      } catch {
        /* silent — static rails fill gaps */
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [hasInitial, initialPopular, initialLegendary, initialRecent]);

  useEffect(() => {
    if (initialActors.length > 0) {
      setActors(initialActors);
      try {
        sessionStorage.setItem(
          ACTORS_CACHE_KEY,
          JSON.stringify({ data: initialActors, timestamp: Date.now() }),
        );
      } catch {
        /* ignore */
      }
      return;
    }

    let cancelled = false;
    const loadActors = async () => {
      try {
        const cached = sessionStorage.getItem(ACTORS_CACHE_KEY);
        if (cached) {
          try {
            const { data, timestamp } = JSON.parse(cached);
            if (
              Date.now() - timestamp < CACHE_TTL_MS &&
              Array.isArray(data) &&
              data.length > 0 &&
              !cancelled
            ) {
              setActors(data);
              return;
            }
          } catch {
            /* invalid cache */
          }
        }

        const res = await fetch("/api/actors/popular?limit=24", {
          cache: "force-cache",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as RailActor[];
        if (!Array.isArray(data) || data.length === 0 || cancelled) return;
        setActors(data);
        sessionStorage.setItem(
          ACTORS_CACHE_KEY,
          JSON.stringify({ data, timestamp: Date.now() }),
        );
      } catch {
        /* keep fallback faces */
      }
    };

    loadActors();
    return () => {
      cancelled = true;
    };
  }, [initialActors]);

  const popularItems =
    popular.length >= LANDING_RAILS_MIN ? null : popularRightNowTargets();
  const legendaryItems =
    legendary.length === LEGENDARY_PERFORMANCE_TARGETS.length
      ? null
      : LEGENDARY_PERFORMANCE_TARGETS;
  const recentItems =
    recent.length >= LANDING_RAILS_MIN ? null : recentFavoritesTargets();

  const body = (
    <div className="ar-browse">
      <header className="ar-mast ar-find ">
        <p className="ar-label">Discover</p>
        <h1>Find a performance to rate</h1>
        <div className="ar-search-box">
          <SearchBar
            placeholder="Search actors and films…"
            showClear
            showSuggestions
            className="w-full [&_input]:bg-transparent [&_input]:border-0 [&_input]:text-white [&_input]:placeholder:text-[#71717a] [&_input]:focus:ring-0 [&_input]:focus:outline-none [&_input]:py-4 [&_input]:text-base sm:[&_input]:text-lg [&_input]:min-h-[52px]"
          />
        </div>
      </header>

      <div className="pb-6 sm:pb-10">
        {!popularItems ? (
          <PosterRail
            title="Popular right now"
            performances={popular}
            characterTargets={POPULAR_RIGHT_NOW_CHARACTER_TARGETS}
          />
        ) : (
          <StaticPosterRail title="Popular right now" items={popularItems} />
        )}

        <ActorRail title="Familiar faces" actors={actors} />

        <LastRatedStrip />

        {!legendaryItems ? (
          <PosterRail
            title="Legendary performances"
            performances={legendary}
            characterTargets={LEGENDARY_PERFORMANCE_TARGETS}
          />
        ) : (
          <StaticPosterRail
            title="Legendary performances"
            items={legendaryItems}
          />
        )}
        {!recentItems ? (
          <PosterRail
            title="Recent favorites"
            performances={recent}
            characterTargets={RECENT_FAVORITES_POOL}
          />
        ) : (
          <StaticPosterRail title="Recent favorites" items={recentItems} />
        )}
      </div>

      {children}
    </div>
  );

  return user ? (
    <SignedInLayout>{body}</SignedInLayout>
  ) : (
    <HomeLayout>{body}</HomeLayout>
  );
}
