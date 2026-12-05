import {
  WEEKLY_RATING_CAP,
  LEADERBOARD_TOP_N,
} from "@/lib/leaderboard/constants"

export type RawWeeklyRatingRow = {
  userId: string
  username: string
  /** Distinct signed-in ratings created in the week (one per performance). */
  ratingCount: number
  /** Earliest createdAt among those ratings (tiebreak). */
  firstRatingAt: Date | string
}

export type LeaderboardEntry = {
  rank: number
  userId: string
  username: string
  /** Count after applying the weekly cap. */
  count: number
}

/**
 * Apply the weekly cap and sort: highest capped count, then earliest to reach that count.
 * Only callers should pass opted-in users — this helper does not know about opt-in.
 */
export function rankWeeklyRatings(
  rows: RawWeeklyRatingRow[],
  options?: { cap?: number; limit?: number },
): LeaderboardEntry[] {
  const cap = options?.cap ?? WEEKLY_RATING_CAP
  const limit = options?.limit ?? LEADERBOARD_TOP_N

  const ranked = rows
    .map((row) => ({
      userId: row.userId,
      username: row.username,
      count: Math.min(Math.max(0, row.ratingCount), cap),
      firstRatingAt:
        row.firstRatingAt instanceof Date
          ? row.firstRatingAt.getTime()
          : new Date(row.firstRatingAt).getTime(),
    }))
    .filter((row) => row.count > 0)
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      return a.firstRatingAt - b.firstRatingAt
    })
    .slice(0, limit)
    .map((row, index) => ({
      rank: index + 1,
      userId: row.userId,
      username: row.username,
      count: row.count,
    }))

  return ranked
}

/**
 * Filter to opted-in users only, then rank.
 * `optedInUserIds` is the set of users with leaderboardOptIn === true.
 */
export function rankOptedInWeeklyRatings(
  rows: RawWeeklyRatingRow[],
  optedInUserIds: Set<string> | ReadonlySet<string>,
  options?: { cap?: number; limit?: number },
): LeaderboardEntry[] {
  return rankWeeklyRatings(
    rows.filter((row) => optedInUserIds.has(row.userId)),
    options,
  )
}

/** Find a user's rank among a full ranked list (not truncated), or null if absent. */
export function findOwnRank(
  allRanked: LeaderboardEntry[],
  userId: string | null | undefined,
): LeaderboardEntry | null {
  if (!userId) return null
  return allRanked.find((row) => row.userId === userId) ?? null
}
