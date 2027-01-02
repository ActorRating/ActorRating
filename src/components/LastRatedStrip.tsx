"use client";

/**
 * Live “Just rated” ticker — polls recent community ratings without shifting the page.
 * Each chip navigates to that performance’s rate page.
 *
 * Reserves strip height while loading so late insertion does not shift layout.
 * Collapses when the feed is empty after the first successful load.
 */

import { useEffect, useState } from "react";
import type { RecentRatingFeedItem } from "@/lib/recent-ratings-feed-types";
import { FixedFillImage } from "@/components/media/FixedFillImage";
import { upgradePosterThumbRes } from "@/components/poster/PosterRails";
import { InstantNavLink } from "@/components/ui/InstantNavLink";
import { Activity, Star } from "lucide-react";

const POLL_MS = 15_000;
function mergeFeed(
  prev: RecentRatingFeedItem[],
  next: RecentRatingFeedItem[],
): RecentRatingFeedItem[] {
  if (next.length === 0) return prev;
  const ordered: RecentRatingFeedItem[] = [];
  const seen = new Set<string>();
  for (const item of next) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    ordered.push(item);
  }
  for (const item of prev) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    ordered.push(item);
  }
  return ordered.slice(0, 32);
}

function Chip({ item }: { item: RecentRatingFeedItem }) {
  const thumb =
    upgradePosterThumbRes(item.posterUrl) ??
    upgradePosterThumbRes(item.actorImageUrl) ??
    item.posterUrl ??
    item.actorImageUrl;
  const year = item.movieYear > 0 ? ` (${item.movieYear})` : "";
  const label = `${item.actorName} in ${item.movieTitle}${year} — rate this performance`;

  return (
    <InstantNavLink
      href={item.rateHref}
      prefetch={false}
      aria-label={label}
      className="ar-feed-item"
    >
      {thumb && (
        <span className="ar-feed-thumb">
          <FixedFillImage src={thumb} alt="" width={48} height={64} />
        </span>
      )}
      <span>
        <strong>{item.actorName}</strong>
        <small>
          {item.movieTitle}
          {year}
        </small>
      </span>
      <b>
        <Star size={14} fill="currentColor" />
        {(item.weightedScore / 10).toFixed(1)}
      </b>
    </InstantNavLink>
  );
}

export function LastRatedStrip() {
  const [items, setItems] = useState<RecentRatingFeedItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/ratings/recent", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { items?: RecentRatingFeedItem[] };
        const next = Array.isArray(data.items) ? data.items : [];
        if (cancelled) return;
        setItems((prev) => mergeFeed(prev, next));
      } catch {
        /* silent */
      } finally {
        if (!cancelled) setLoaded(true);
      }
    };

    load();
    const id = window.setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  if (loaded && !items.length) return null;
  return (
    <section
      className="ar-block ar-feed"
      aria-label="Just rated"
      aria-busy={!loaded}
    >
      <div className="ar-heading">
        <h2>
          <Activity aria-hidden />
          Just rated
        </h2>
        <span className="ar-label">Community</span>
      </div>
      <div className="ar-feed-track">
        {items.map((item) => (
          <Chip key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
