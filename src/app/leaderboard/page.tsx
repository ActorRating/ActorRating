import type { Metadata } from "next"
import Link from "next/link"
import { LandingLayout } from "@/components/layout"
import { FixedFillImage, portraitFallback } from "@/components/media/FixedFillImage"
import { auth } from "@/auth"
import { getWeeklyLeaderboard, type LeaderboardSpotlight } from "@/lib/leaderboard/service"
import type { LeaderboardEntry } from "@/lib/leaderboard/ranking"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Weekly leaderboard",
  description:
    "Opt-in weekly ratings leaderboard on ActorRating — usernames only, Mon–Sun Europe/Istanbul.",
  alternates: { canonical: "https://actorrating.com/leaderboard" },
}

const DISPLAY =
  'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif'

const RANK_TONE = ["text-[#FFD700]", "text-zinc-200", "text-[#E0A060]"]

function RankMark({ rank }: { rank: number }) {
  const tone = RANK_TONE[rank - 1] ?? "text-zinc-500"
  return (
    <span className={`w-8 text-sm font-semibold tabular-nums shrink-0 ${tone}`}>
      {rank}
    </span>
  )
}

function SpotlightThumb({
  spotlight,
  username,
}: {
  spotlight: LeaderboardSpotlight | undefined
  username: string
}) {
  const src = spotlight?.actorImageUrl ?? spotlight?.moviePosterUrl ?? null
  const alt = spotlight?.actorName
    ? `${username} rated ${spotlight.actorName}`
    : username
  return (
    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-white/10">
      {src ? (
        <FixedFillImage src={src} alt={alt} width={44} height={44} className="object-cover object-top" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-zinc-800 to-black text-[11px] font-semibold text-zinc-400">
          {portraitFallback(username)}
        </div>
      )}
    </div>
  )
}

function RankTable({
  rows,
  spotlights,
  emptyLabel,
  highlightUserId,
}: {
  rows: LeaderboardEntry[]
  spotlights: Record<string, LeaderboardSpotlight>
  emptyLabel: string
  highlightUserId?: string | null
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-zinc-500 py-8 text-center">{emptyLabel}</p>
  }

  return (
    <ol className="divide-y divide-white/[0.06]">
      {rows.map((row) => {
        const isMe = highlightUserId && row.userId === highlightUserId
        const spotlight = spotlights[row.userId]
        return (
          <li key={row.userId}>
            <Link
              href={`/u/${encodeURIComponent(row.username)}`}
              className={`flex items-center gap-3 py-3 px-1 transition-colors hover:bg-white/[0.03] ${
                isMe ? "text-[#FFD700]" : "text-white"
              }`}
            >
              <RankMark rank={row.rank} />
              <SpotlightThumb spotlight={spotlight} username={row.username} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm sm:text-base font-medium">
                  {row.username}
                  {isMe ? (
                    <span className="ml-2 text-[10px] uppercase tracking-wider text-[#FFD700]/70">
                      you
                    </span>
                  ) : null}
                </p>
                {spotlight?.movieTitle ? (
                  <p className="truncate text-xs text-zinc-500">
                    {spotlight.actorName ? `${spotlight.actorName} · ` : ""}
                    {spotlight.movieTitle}
                  </p>
                ) : (
                  <p className="text-xs text-zinc-600">No portrait this week</p>
                )}
              </div>
              <span className="text-sm tabular-nums text-zinc-400 shrink-0">
                {row.count}
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

const EMPTY_BOARD = {
  weekStartKey: "",
  weekStartIso: "",
  weekEndIso: "",
  timezone: "Europe/Istanbul",
  weeklyCap: 50,
  thisWeek: [] as LeaderboardEntry[],
  lastWeek: [] as LeaderboardEntry[],
  lastWeekStartKey: "",
  me: null,
  optedIn: false,
  thisWeekSpotlights: {} as Record<string, LeaderboardSpotlight>,
  lastWeekSpotlights: {} as Record<string, LeaderboardSpotlight>,
}

export default async function WeeklyLeaderboardPage() {
  const session = await auth()
  const viewerId = session?.user?.id ?? null

  let board: Awaited<ReturnType<typeof getWeeklyLeaderboard>>
  try {
    board = await getWeeklyLeaderboard({ viewerUserId: viewerId })
  } catch {
    board = EMPTY_BOARD
  }

  const meOutsideTop =
    board.me && !board.thisWeek.some((row) => row.userId === board.me?.userId)
      ? board.me
      : null

  return (
    <LandingLayout>
      <main className="min-h-[70vh] bg-black text-white">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 pt-[6.5rem] sm:pt-[7.5rem] pb-16">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-3">
            Community
          </p>
          <h1
            className="text-3xl sm:text-5xl font-semibold tracking-tight mb-3"
            style={{ fontFamily: DISPLAY }}
          >
            Weekly leaderboard
          </h1>
          <p className="text-[15px] text-zinc-400 leading-relaxed mb-2 max-w-xl">
            Most signed-in ratings this week (Mon–Sun, Europe/Istanbul). Opt-in
            only — usernames, nothing else. Cap {board.weeklyCap} ratings/week.
            The portrait is a performance they rated, when we have one.
          </p>
          {board.weekStartKey ? (
            <p className="text-xs text-zinc-600 mb-8">Week of {board.weekStartKey}</p>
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
              <Link href="/profile" className="text-sm text-[#FFD700] hover:underline shrink-0">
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
              <h2 className="text-lg font-semibold text-white" style={{ fontFamily: DISPLAY }}>
                This week
              </h2>
              <span className="text-xs uppercase tracking-wider text-zinc-600">
                Ratings
              </span>
            </div>
            <div className="rounded-md border border-white/[0.08] bg-[#101010] px-3 sm:px-4">
              <RankTable
                rows={board.thisWeek}
                spotlights={board.thisWeekSpotlights}
                emptyLabel="No opted-in ratings yet this week."
                highlightUserId={viewerId}
              />
              {meOutsideTop ? (
                <div className="border-t border-white/[0.06]">
                  <div className="flex items-center gap-3 py-3 text-[#FFD700]">
                    <RankMark rank={meOutsideTop.rank} />
                    <SpotlightThumb
                      spotlight={board.thisWeekSpotlights[meOutsideTop.userId]}
                      username={meOutsideTop.username}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {meOutsideTop.username}
                        <span className="ml-2 text-[10px] uppercase tracking-wider text-[#FFD700]/70">
                          you
                        </span>
                      </p>
                    </div>
                    <span className="text-sm tabular-nums text-zinc-400">
                      {meOutsideTop.count}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          <section>
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-lg font-semibold text-white" style={{ fontFamily: DISPLAY }}>
                Last week
              </h2>
              <span className="text-xs uppercase tracking-wider text-zinc-600">
                Top 10
              </span>
            </div>
            <div className="rounded-md border border-white/[0.08] bg-[#101010] px-3 sm:px-4">
              <RankTable
                rows={board.lastWeek}
                spotlights={board.lastWeekSpotlights}
                emptyLabel="No results from last week yet."
              />
            </div>
          </section>
        </div>
      </main>
    </LandingLayout>
  )
}
