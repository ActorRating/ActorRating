"use client";
import { useEffect, useRef } from "react";
import { Check, Lock, X } from "lucide-react";
import { BADGE_CONFIGS, getLevelProgress } from "@/lib/badges";
import { Medal } from "@/components/badges/Badge";

type Props = { isOpen: boolean; onClose: () => void; ratingCount: number };

export function ProgressModal({ isOpen, onClose, ratingCount }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { currentBadge, nextBadge, ratingsNeeded } =
    getLevelProgress(ratingCount);
  useEffect(() => {
    if (!isOpen || !dialog.current) return;
    const el = dialog.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    el.showModal();
    root.style.overflow = "hidden";
    return () => {
      el.close();
      root.style.overflow = overflow;
    };
  }, [isOpen]);
  if (!isOpen) return null;
  return (
    <dialog
      ref={dialog}
      className="ar-medal-case"
      aria-labelledby="medals-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <div>
        <button
          type="button"
          className="ar-circle"
          onClick={onClose}
          aria-label="Close badges"
        >
          <X size={19} />
        </button>
        <p className="ar-label">Your collection</p>
        <h2 id="medals-title">Rating badges</h2>
        <p>
          {nextBadge
            ? `${ratingsNeeded} more ${ratingsNeeded === 1 ? "rating" : "ratings"} to unlock ${nextBadge.name}.`
            : "You’ve collected every rating badge."}
        </p>
        <ol>
          {BADGE_CONFIGS.filter((b) => b.type === "level").map((b) => {
            const locked = ratingCount < (b.minRatings ?? 0);
            return (
              <li key={b.id} data-current={b.id === currentBadge?.id}>
                <Medal badge={b} locked={locked} />
                <div>
                  <strong>{b.name}</strong>
                  <small>
                    {b.minRatings} {b.minRatings === 1 ? "rating" : "ratings"}
                  </small>
                </div>
                <span>
                  {locked ? (
                    <>
                      <Lock size={14} />
                      Locked
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      {b.id === currentBadge?.id ? "Current" : "Earned"}
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        <p>
          Rate a new performance to move up. Editing a score keeps your total
          the same.
        </p>
      </div>
    </dialog>
  );
}
