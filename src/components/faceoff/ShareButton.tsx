"use client"

import React, { useState } from "react"
import { trackFaceOff } from "@/lib/analytics"
import { ShareSaveCard } from "@/components/share/ShareSaveCard"
import { faceoffCardImagePath } from "@/lib/share/cardUrls"

export function ShareButton({
  leftId,
  rightId,
  disabled,
  shareId = null,
  pick = null,
  mode = null,
}: {
  leftId: string
  rightId: string
  disabled?: boolean
  shareId?: string | null
  pick?: "left" | "right" | null
  mode?: string | null
}) {
  const [label, setLabel] = useState("Share")
  const [open, setOpen] = useState(false)
  const [share, setShare] = useState<{ publicId: string; path: string; question: string; message: string; mode: string | null } | null>(
    shareId
      ? {
          publicId: shareId,
          path: `/faceoff/matchup/${shareId}`,
          question: "Face-Off",
          message: "Which performance wins? Make your pick on ActorRating.",
          mode,
        }
      : null,
  )

  async function ensureShare() {
    if (share) return share
    const res = await fetch("/api/faceoff/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ leftId, rightId }),
    })
    if (!res.ok) {
      setLabel("Share unavailable")
      return null
    }
    const data = await res.json()
    const next = {
      publicId: data.publicId as string,
      path: data.path as string,
      question: (data.question as string) || "Face-Off",
      message: (data.message as string) || "Which performance wins? Make your pick on ActorRating.",
      mode: (data.mode as string) ?? mode,
    }
    setShare(next)
    trackFaceOff("faceoff_shared", { mode: next.mode }, `share:${next.publicId}`)
    return next
  }

  async function onToggle() {
    const next = await ensureShare()
    if (!next) return
    setOpen((value) => !value)
    setLabel("Share")
  }

  const pageUrl =
    typeof window !== "undefined" && share
      ? new URL(share.path, window.location.origin).toString()
      : share?.path || "/faceoff"

  return (
    <div className="col-span-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => void onToggle()}
        aria-label="Share this matchup"
        className="flex min-h-11 w-full items-center justify-center rounded-md border border-white/10 bg-white/[0.03] px-2 text-xs font-semibold text-zinc-300 hover:border-[#FFD700]/40 hover:text-[#FFD700] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD700] disabled:opacity-40"
      >
        {label}
      </button>
      {open && share ? (
        <div className="fixed inset-0 z-[80] bg-black/80" role="presentation" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Face-Off card"
            className="absolute inset-x-0 bottom-0 max-h-[92vh] overflow-y-auto border-t border-[#FFD700]/20 bg-black px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto w-full max-w-md space-y-3">
              <p className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-[#FFD700]/80">
                Face-Off card
              </p>
              <ShareSaveCard
                pngUrl={faceoffCardImagePath({
                  shareId: share.publicId,
                  leftId,
                  rightId,
                  pick,
                  size: "portrait",
                })}
                filename="faceoff-verdict.png"
                pageUrl={pageUrl}
                title={share.question}
                text={share.message}
                preview
                analytics={{ kind: "faceoff", mode: share.mode, shareId: share.publicId }}
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full text-center text-xs text-zinc-500 hover:text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
