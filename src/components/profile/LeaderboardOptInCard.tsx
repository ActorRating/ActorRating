"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Trophy } from "lucide-react"

export function LeaderboardOptInCard() {
  const [optIn, setOptIn] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/user/leaderboard-opt-in")
        if (!res.ok) throw new Error("failed")
        const json = (await res.json()) as { leaderboardOptIn: boolean }
        if (!cancelled) setOptIn(json.leaderboardOptIn)
      } catch {
        if (!cancelled) setError(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = async (next: boolean) => {
    setSaving(true)
    setError(false)
    try {
      const res = await fetch("/api/user/leaderboard-opt-in", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leaderboardOptIn: next }),
      })
      if (!res.ok) throw new Error("failed")
      const json = (await res.json()) as { leaderboardOptIn: boolean }
      setOptIn(json.leaderboardOptIn)
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative bg-[#141414] rounded-md p-5 sm:p-6 border border-white/[0.08]">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-[#FFD700]/20 rounded-lg flex items-center justify-center">
          <Trophy className="w-5 h-5 text-[#FFD700]" />
        </div>
        <h3 className="font-semibold text-white">Weekly leaderboard</h3>
      </div>
      <p className="text-sm text-gray-400 mb-4">
        Opt in to show your <span className="text-zinc-300">username only</span> on
        the public weekly ratings board. Off by default. Leave anytime.
      </p>

      {error && optIn === null ? (
        <p className="text-sm text-zinc-500">Couldn’t load this setting.</p>
      ) : optIn === null ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={optIn}
              disabled={saving}
              onChange={(e) => toggle(e.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-black accent-[#FFD700]"
            />
            <span className="text-sm text-white">
              Show my username on the weekly leaderboard
            </span>
          </label>
          <Link
            href="/leaderboard"
            className="text-sm text-[#FFD700] hover:underline shrink-0"
          >
            View board
          </Link>
        </div>
      )}
      {error && optIn !== null ? (
        <p className="text-xs text-red-400 mt-2">Couldn’t save. Try again.</p>
      ) : null}
    </div>
  )
}
