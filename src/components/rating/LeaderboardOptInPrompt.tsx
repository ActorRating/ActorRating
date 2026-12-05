"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"

const DISMISS_KEY = "ar_lb_optin_prompt_dismissed"

/**
 * One-tap prompt after a user's 3rd signed-in rating.
 * Only shown when not already opted in and not dismissed this session.
 */
export function LeaderboardOptInPrompt({ ratingCount }: { ratingCount: number }) {
  const [visible, setVisible] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (ratingCount !== 3) return
    if (typeof window !== "undefined" && sessionStorage.getItem(DISMISS_KEY)) return

    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/user/leaderboard-opt-in")
        if (!res.ok) return
        const json = (await res.json()) as { leaderboardOptIn: boolean }
        if (!cancelled && !json.leaderboardOptIn) setVisible(true)
      } catch {
        /* ignore */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [ratingCount])

  if (!visible) return null

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, "1")
    setVisible(false)
  }

  const optIn = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/user/leaderboard-opt-in", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leaderboardOptIn: true }),
      })
      if (res.ok) {
        sessionStorage.setItem(DISMISS_KEY, "1")
        setVisible(false)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-md bg-[#141414] border border-[#FFD700]/25 p-4 sm:p-5 space-y-3"
    >
      <p className="text-sm sm:text-[15px] font-semibold text-white text-center">
        Show your username on the weekly leaderboard?
      </p>
      <p className="text-xs text-zinc-500 text-center">
        Username only — no avatar, school, or real name. You can turn this off anytime.
      </p>
      <div className="flex flex-col sm:flex-row gap-2 sm:justify-center">
        <button
          type="button"
          disabled={saving}
          onClick={optIn}
          className="h-11 px-4 rounded-md font-medium text-black disabled:opacity-50"
          style={{
            background:
              "linear-gradient(135deg, #FFE55C 0%, #FFD700 40%, #FFA500 85%, #FF8C00 100%)",
          }}
        >
          Yes, show my username
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="h-11 px-4 rounded-md border border-white/10 bg-white/5 text-zinc-400 text-sm"
        >
          Not now
        </button>
      </div>
      <p className="text-center text-xs text-zinc-600">
        <Link href="/leaderboard" className="text-[#FFD700]/80 hover:underline">
          See the board
        </Link>
      </p>
    </motion.div>
  )
}
