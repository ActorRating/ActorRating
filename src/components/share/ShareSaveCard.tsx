"use client"

import React, { useState } from "react"
import { Download, Link2, Share2 } from "lucide-react"
import { trackFaceOff, trackShareRating } from "@/lib/analytics"

type RatingAnalytics = {
  kind: "rating"
  share_url_kind?: "r_slug" | "rate_slug" | "rate_query" | "unknown"
  actor_slug?: string | null
  movie_slug?: string | null
  surface?: "rate_success" | "share_page" | "other"
}

type FaceOffAnalytics = {
  kind: "faceoff"
  mode?: string | null
  shareId?: string | null
}

export function ShareSaveCard({
  pngUrl,
  filename,
  pageUrl,
  title,
  text,
  preview = false,
  compact = false,
  analytics,
}: {
  pngUrl: string
  filename: string
  pageUrl: string
  title: string
  text: string
  preview?: boolean
  compact?: boolean
  analytics: RatingAnalytics | FaceOffAnalytics
}) {
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function track(platform: "native" | "clipboard") {
    if (analytics.kind === "rating") {
      trackShareRating({
        platform,
        share_url_kind: analytics.share_url_kind,
        actor_slug: analytics.actor_slug,
        movie_slug: analytics.movie_slug,
        surface: analytics.surface,
      })
      return
    }
    trackFaceOff(
      "faceoff_shared",
      { mode: analytics.mode ?? null },
      analytics.shareId ? `share:${analytics.shareId}:${platform}` : undefined,
    )
  }

  async function fetchPngFile(): Promise<File> {
    const res = await fetch(pngUrl)
    if (!res.ok) throw new Error("Could not load card")
    const blob = await res.blob()
    const type = blob.type === "image/png" ? "image/png" : "image/png"
    return new File([blob], filename, { type })
  }

  function downloadFile(file: File) {
    const url = URL.createObjectURL(file)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  async function onSave() {
    setBusy(true)
    setStatus(null)
    try {
      const file = await fetchPngFile()
      downloadFile(file)
      track("native")
      setStatus("PNG saved")
    } catch {
      setStatus("Could not save PNG")
    } finally {
      setBusy(false)
    }
  }

  async function onShare() {
    setBusy(true)
    setStatus(null)
    try {
      const file = await fetchPngFile()
      const canShareFiles =
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      if (canShareFiles && navigator.share) {
        await navigator.share({ files: [file], title, text, url: pageUrl })
        track("native")
        setStatus("Shared")
        return
      }
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title, text, url: pageUrl })
        track("native")
        setStatus("Shared")
        return
      }
      downloadFile(file)
      await navigator.clipboard.writeText(pageUrl)
      track("clipboard")
      setStatus("PNG saved · link copied")
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus(null)
      } else {
        try {
          await navigator.clipboard.writeText(pageUrl)
          track("clipboard")
          setStatus("Link copied")
        } catch {
          setStatus("Share unavailable")
        }
      }
    } finally {
      setBusy(false)
    }
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(pageUrl)
      track("clipboard")
      setStatus("Link copied")
    } catch {
      setStatus("Could not copy link")
    }
  }

  const buttonClass = compact
    ? "flex min-h-11 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] px-2 text-xs font-semibold text-zinc-300 hover:border-[#FFD700]/40 hover:text-[#FFD700] disabled:opacity-40"
    : "inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md px-2 text-[11px] font-bold uppercase tracking-wide sm:px-3 sm:text-xs"

  return (
    <div className={compact ? "w-full" : "mx-auto w-full max-w-md space-y-3"}>
      {preview ? (
        <div className="overflow-hidden rounded-xl border border-[#FFD700]/20 bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pngUrl} alt={title} className="h-auto w-full object-contain" />
        </div>
      ) : null}
      <div className={compact ? "grid grid-cols-3 gap-2" : "flex gap-2"}>
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={busy}
          className={compact ? buttonClass : `${buttonClass} bg-[#FFD700] text-black`}
        >
          {compact ? "Save PNG" : (<><Download className="h-4 w-4" /> Save PNG</>)}
        </button>
        <button
          type="button"
          onClick={() => void onShare()}
          disabled={busy}
          className={compact ? buttonClass : `${buttonClass} border border-[#FFD700]/40 text-[#FFD700]`}
        >
          {compact ? "Share Card" : (<><Share2 className="h-4 w-4" /> Share Card</>)}
        </button>
        <button
          type="button"
          onClick={() => void onCopy()}
          className={compact ? buttonClass : `${buttonClass} border border-white/15 text-white`}
        >
          {compact ? (status === "Link copied" ? "Copied" : "Copy Link") : (<><Link2 className="h-4 w-4" /> Copy Link</>)}
        </button>
      </div>
      <p className="min-h-4 text-center text-xs text-[#FFD700]" role="status">
        {status ?? "\u00a0"}
      </p>
    </div>
  )
}
