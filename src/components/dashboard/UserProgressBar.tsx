"use client";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Badge, Medal } from "@/components/badges/Badge";
import { getLevelProgress, getUserBadges } from "@/lib/badges";
import { ProgressModal } from "./ProgressModal";

type Progress = {
  ratingCount: number;
  isFirstRater?: boolean;
  isFoundingMember?: boolean;
};
export function UserProgressBar() {
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    fetch("/api/user/level-progress", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const progress: Progress = await response.json();
        if (!Number.isFinite(progress.ratingCount)) throw Error();
        if (!controller.signal.aborted) setData(progress);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  if (!data)
    return (
      <div className="ar-progress ar-progress-wait" role="status">
        {error ? (
          <button type="button" onClick={() => retry((n) => n + 1)}>
            Couldn’t load badges. Try again
          </button>
        ) : (
          "Loading badges…"
        )}
      </div>
    );
  const { ratingCount, isFirstRater, isFoundingMember } = data;
  const { currentBadge, nextBadge, ratingsNeeded, progress } =
    getLevelProgress(ratingCount);
  const badges = getUserBadges(ratingCount, isFoundingMember, isFirstRater);
  const special = badges.filter((b) => b.type !== "level");
  const shown = currentBadge ?? nextBadge;
  return (
    <>
      <button
        type="button"
        className="ar-progress"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="View rating badges and progress"
      >
        {shown && <Medal badge={shown} locked={!currentBadge} />}
        <span className="ar-progress-info">
          <span className="ar-label">
            {ratingCount} {ratingCount === 1 ? "rating" : "ratings"}
          </span>
          <strong>{currentBadge?.name || "Start your collection"}</strong>
          <span className="ar-progress-meter">
            <span style={{ width: progress + "%" }} />
          </span>
          <small>
            {nextBadge
              ? `${ratingsNeeded} more ${ratingsNeeded === 1 ? "rating" : "ratings"} to ${nextBadge.name}`
              : "All four badges earned"}
          </small>
        </span>
        <ChevronRight aria-hidden size={19} />
        {special.length > 0 && (
          <span className="ar-special">
            {special.map((b) => (
              <Badge key={b.id} badge={b} />
            ))}
          </span>
        )}
      </button>
      <ProgressModal
        isOpen={open}
        onClose={() => setOpen(false)}
        ratingCount={ratingCount}
      />
    </>
  );
}
