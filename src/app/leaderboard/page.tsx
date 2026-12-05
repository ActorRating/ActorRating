import type { Metadata } from "next"
import Link from "next/link"
import { LandingLayout } from "@/components/layout"
import { auth } from "@/auth"
import { getWeeklyLeaderboard } from "@/lib/leaderboard/service"
import type { LeaderboardEntry } from "@/lib/leaderboard/ranking"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Weekly leaderboard",
  description:
    "Opt-in weekly ratings leaderboard on ActorRating — usernames only, Mon–Sun Europe/Istanbul.",
  alternates: { canonical: "https://actorrating.com/leaderboard" },
}

function RankTable({
  rows,
  emptyLabel,
  highlightUserId,
}: {
  rows: LeaderboardEntry[]
  emptyLabel: string
  highlightUserId?: string | null
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-zinc-500 py-6 text-center">{emptyLabel}</p>
  }

  return (
    <ol className="divide-y divide-white/[0.06]">
      {rows.map((row) => {
        const isMe = highlightUserId && row.userId === highlightUserId
        return (
          <li
            key={row.userId}
            className={`flex items-center justify-between gap-4 py-3 px-1 ${
              isMe ? "text-[#FFD700]" : "text-white"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 text-sm tabular-nums text-zinc-500 shrink-0">
                {row.rank}
              </span>
              <Link
                href={`/u/${encodeURIComponent(row.username)}`}
                className="truncate text-sm sm:text-base font-medium hover:underline"
              >
                {row.username}
              </Link>
              {isMe ? (
                <span className="text-[10px] uppercase tracking-wider text-[#FFD700]/70 shrink-0">
                  you
                </span>
              ) : null}
            </div>
            <span className="text-sm tabular-nums text-zinc-400 shrink-0">
              {row.count}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export default async function WeeklyLeaderboardPage() {
  const session = await auth()
  const viewerId = session?.user?.id ?? null

  let board: Awaited<ReturnType<typeof getWeeklyLeaderboard>>
  try {
    board = await getWeeklyLeaderboard({ viewerUserId: viewerId })
  } catch {
    board = {
      weekStartKey: "",
      weekStartIso: "",
      weekEndIso: "",
      timezone: "Europe/Istanbul",
      weeklyCap: 50,
      thisWeek: [],
      lastWeek: [],
      lastWeekStartKey: "",
      me: null,
      optedIn: false,
    }
  }

  const meOutsideTop =
    board.me && !board.thisWeek.some((row) => row.userId === board.me?.userId)
      ? board.me
      : null

  return (
    <LandingLayout>
      <main className="min-h-[70vh] bg-black text-white">
        <div className="max-w-2xl mx-auto px-5 sm:px-8 pt-[6.5rem] sm:pt-[7.5rem] pb-16">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-3">
            Community
          </p>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight mb-3"
            style={{
              fontFamily:
                'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif',
            }}
          >
            Weekly leaderboard
          </h1>
          <p className="text-[15px] text-zinc-500 leading-relaxed mb-2 max-w-xl">
            Most signed-in ratings this week (Mon–Sun, Europe/Istanbul). Opt-in
            only — usernames, nothing else. Cap {board.weeklyCap} ratings/week.
          </p>
          {board.weekStartKey ? (
            <p className="text-xs text-zinc-600 mb-8">
              Week of {board.weekStartKey}
            </p>
          ) : (
            <p className="text-xs text-zinc-600 mb-8">Week resets every Monday.</p>
          )}

          {viewerId ? (
            <div className="mb-8 rounded-md border border-white/[0.08] bg-[#141414] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-sm text-zinc-400">
                {board.optedIn
                  ? "Your username is visible on this board."
                  : "You’re not on the board yet — opt in from your profile."}
              </p>
              <Link
                href="/profile"
                className="text-sm text-[#FFD700] hover:underline shrink-0"
              >
                {board.optedIn ? "Manage in profile" : "Opt in on profile"}
              </Link>
            </div>
          ) : (
            <div className="mb-8 text-sm text-zinc-500">
              <Link href="/auth/signin" className="text-[#FFD700] hover:underline">
                Sign in
              </Link>{" "}
              to opt in and see your rank.
            </div>
          )}

          <section className="mb-12">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-lg font-semibold text-white">This week</h2>
              <span className="text-xs text-zinc-600">Top {board.thisWeek.length || 20}</span>
            </div>
            <div className="rounded-md border border-white/[0.08] bg-[#141414] px-4 sm:px-5">
              <RankTable
                rows={board.thisWeek}
                emptyLabel="No opted-in ratings yet this week."
                highlightUserId={viewerId}
              />
              {meOutsideTop ? (
                <div className="border-t border-white/[0.06] py-3 flex items-center justify-between text-[#FFD700]">
                  <div className="flex items-center gap-3">
                    <span className="w-8 text-sm tabular-nums text-zinc-500">
                      {meOutsideTop.rank}
                    </span>
                    <span className="text-sm font-medium">{meOutsideTop.username}</span>
                    <span className="text-[10px] uppercase tracking-wider text-[#FFD700]/70">
                      you
                    </span>
                  </div>
                  <span className="text-sm tabular-nums text-zinc-400">
                    {meOutsideTop.count}
                  </span>
                </div>
              ) : null}
            </div>
          </section>

          <section>
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-lg font-semibold text-white">Last week</h2>
              <span className="text-xs text-zinc-600">Top 10</span>
            </div>
            <div className="rounded-md border border-white/[0.08] bg-[#141414] px-4 sm:px-5">
              <RankTable
                rows={board.lastWeek}
                emptyLabel="No results from last week yet."
              />
            </div>
          </section>
        </div>
      </main>
    </LandingLayout>
  )
}
