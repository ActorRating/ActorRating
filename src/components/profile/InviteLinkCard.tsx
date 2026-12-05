"use client"

import { useEffect, useState } from "react"
import { Copy, Link2, Share2 } from "lucide-react"

type InvitePayload = {
  code: string
  url: string
  joinedCount: number
}

export function InviteLinkCard() {
  const [data, setData] = useState<InvitePayload | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/user/invite")
        if (!res.ok) throw new Error("failed")
        const json = (await res.json()) as InvitePayload
        if (!cancelled) setData(json)
      } catch {
        if (!cancelled) setError(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const copy = async () => {
    if (!data?.url) return
    try {
      await navigator.clipboard.writeText(data.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* ignore */
    }
  }

  const share = async () => {
    if (!data?.url) return
    const text = "Join me on ActorRating — rate acting performances"
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "ActorRating", text, url: data.url })
      } else {
        await copy()
      }
    } catch {
      await copy()
    }
  }

  return (
    <div className="relative bg-[#141414] rounded-md p-5 sm:p-6 border border-white/[0.08]">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-[#FFD700]/20 rounded-lg flex items-center justify-center">
          <Link2 className="w-5 h-5 text-[#FFD700]" />
        </div>
        <h3 className="font-semibold text-white">Your invite link</h3>
      </div>
      <p className="text-sm text-gray-400 mb-4">
        Share your link. We only store who invited whom — no contacts, no emails.
      </p>

      {error ? (
        <p className="text-sm text-zinc-500">Couldn’t load your invite link.</p>
      ) : !data ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <input
              readOnly
              value={data.url}
              className="flex-1 h-12 px-3 rounded-md bg-black/40 border border-white/10 text-sm text-zinc-300 truncate"
              aria-label="Your invite link"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copy}
                className="h-12 px-4 rounded-md border border-[#FFD700]/30 bg-[#FFD700]/10 hover:bg-[#FFD700]/20 text-[#FFD700] font-medium transition-colors flex items-center gap-2"
              >
                <Copy className="w-4 h-4" />
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={share}
                className="h-12 px-4 rounded-md border border-white/10 bg-white/5 hover:bg-white/10 text-zinc-300 font-medium transition-colors flex items-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </div>
          </div>
          <p className="text-sm text-zinc-400">
            <span className="text-white font-semibold tabular-nums">{data.joinedCount}</span>{" "}
            {data.joinedCount === 1 ? "person" : "people"} joined with your link
          </p>
        </>
      )}
    </div>
  )
}
