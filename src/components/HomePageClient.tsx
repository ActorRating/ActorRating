// src/components/HomePageClient.tsx
"use client";

import "@/lib/mql-polyfill";

import { WeeklyFeature } from "@/components/cinema/WeeklyFeature";
import { useEffect, useState } from "react";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import {
  LEGENDARY_PERFORMANCE_TARGETS,
  POPULAR_RIGHT_NOW_CHARACTER_TARGETS,
  RECENT_FAVORITES_POOL,
  popularRightNowTargets,
  recentFavoritesTargets,
  DAILY_RAIL_COUNT,
} from "@/lib/performances-page-targets";
import type { EnrichedPerformance } from "@/lib/performances-by-lookup";
import {
  type HomeRole,
  HOME_PRIMARY_RATE_HREF,
} from "@/lib/home-featured-performance";
import { CinemaHome } from "@/components/cinema/CinemaHome";
import { trackHomeRateClick } from "@/lib/analytics";

import type { PerformanceOfTheWeekPayload } from "@/lib/performance-of-the-week/types";
import { LastRatedStrip } from "@/components/LastRatedStrip";

import { PosterRail, StaticPosterRail } from "@/components/poster/PosterRails";

const FALLBACK_LEGENDARY = LEGENDARY_PERFORMANCE_TARGETS;
const LANDING_RAILS_MIN = Math.max(6, DAILY_RAIL_COUNT - 2);

export function ClosingStrip() {
  return (
    <section className="ar-final">
      <div>
        <p className="ar-label">Your turn</p>
        <h2>
          Which performance <em>stayed with you?</em>
        </h2>
        <p>
          Give the role a quick score or rate five aspects of the acting. See
          how your take compares with the community.
        </p>
        <div className="ar-actions">
          <Link
            className="ar-gold"
            href={HOME_PRIMARY_RATE_HREF}
            onClick={() => trackHomeRateClick("closing")}
          >
            Rate a performance <ArrowUpRight size={19} />
          </Link>
          <Link href="/auth/register" className="ar-outline">
            Create free account
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function HomePageClient({
  initialPopular = [],
  initialLegendary = [],
  initialRecent = [],
  featuredRoles,
  weeklyFeatured: weeklyFeaturedProp = null,
  faceoffEnabled = false,
}: {
  initialPopular?: EnrichedPerformance[];
  initialLegendary?: EnrichedPerformance[];
  initialRecent?: EnrichedPerformance[];
  featuredRoles: HomeRole[];
  weeklyFeatured?: PerformanceOfTheWeekPayload | null;
  faceoffEnabled?: boolean;
}) {
  const [weeklyFeatured, setWeeklyFeatured] =
    useState<PerformanceOfTheWeekPayload | null>(weeklyFeaturedProp);
  const [popular, setPopular] = useState<EnrichedPerformance[]>(initialPopular);
  const [legendary, setLegendary] =
    useState<EnrichedPerformance[]>(initialLegendary);
  const [recent, setRecent] = useState<EnrichedPerformance[]>(initialRecent);

  useEffect(() => {
    if (weeklyFeaturedProp) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/performance-of-the-week", {
          cache: "force-cache",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as PerformanceOfTheWeekPayload;
        if (!data?.actorName || cancelled) return;
        setWeeklyFeatured(data);
      } catch {
        /* silent */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [weeklyFeaturedProp]);

  useEffect(() => {
    const railsReady =
      popular.length >= LANDING_RAILS_MIN &&
      legendary.length >= LANDING_RAILS_MIN &&
      recent.length >= LANDING_RAILS_MIN;
    if (railsReady) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/performances/landing-rails", {
          cache: "force-cache",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data.popular) && data.popular.length > 0) {
          setPopular(data.popular);
        }
        if (Array.isArray(data.legendary) && data.legendary.length > 0) {
          setLegendary(data.legendary);
        }
        if (Array.isArray(data.recent) && data.recent.length > 0) {
          setRecent(data.recent);
        }
      } catch {
        /* silent — static rails fill gaps */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [popular.length, legendary.length, recent.length]);

  const popularFallback = popularRightNowTargets();
  const recentFallback = recentFavoritesTargets();

  // Prefer DB rows when complete enough; otherwise today's editorial slice
  // so missing catalog entries never drop posters from a rail.
  const popularItems =
    popular.length >= LANDING_RAILS_MIN ? null : popularFallback;
  const legendaryItems =
    legendary.length === LEGENDARY_PERFORMANCE_TARGETS.length
      ? null
      : FALLBACK_LEGENDARY;
  const recentItems =
    recent.length >= LANDING_RAILS_MIN ? null : recentFallback;

  const [collection, setCollection] = useState(0);
  const collections = [
    {
      label: "Popular now",
      rows: popular,
      fallback: popularItems,
      targets: POPULAR_RIGHT_NOW_CHARACTER_TARGETS,
    },
    {
      label: "Legendary",
      rows: legendary,
      fallback: legendaryItems,
      targets: LEGENDARY_PERFORMANCE_TARGETS,
    },
    {
      label: "Recent favorites",
      rows: recent,
      fallback: recentItems,
      targets: RECENT_FAVORITES_POOL,
    },
  ];
  const active = collections[collection];
  const shelf = {
    title: "Explore performances",
    priorityCount: 0,
    filters: (
      <div
        className="ar-switch"
        role="group"
        aria-label="Performance collection"
      >
        {collections.map(({ label }, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={collection === i}
            onClick={(event) => {
              const section = event.currentTarget.closest("section");
              section
                ?.querySelector(".ar-track")
                ?.scrollTo({ left: 0, behavior: "instant" });
              setCollection(i);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    ),
  };
  return (
    <>
      <CinemaHome roles={featuredRoles} faceoffEnabled={faceoffEnabled} />
      {weeklyFeatured && <WeeklyFeature featured={weeklyFeatured} />}
      {active.fallback ? (
        <StaticPosterRail {...shelf} items={active.fallback} />
      ) : (
        <PosterRail
          {...shelf}
          performances={active.rows}
          characterTargets={active.targets}
        />
      )}
      <LastRatedStrip />
    </>
  );
}
