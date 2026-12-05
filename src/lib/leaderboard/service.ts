import "server-only"
import { prisma } from "@/lib/prisma"
import {
  LEADERBOARD_LAST_WEEK_TOP_N,
  LEADERBOARD_TOP_N,
  WEEKLY_RATING_CAP,
} from "@/lib/leaderboard/constants"
import {
  getIstanbulWeekBounds,
  getPreviousIstanbulWeekBounds,
  type WeekBounds,
} from "@/lib/leaderboard/week"
import {
  findOwnRank,
  rankWeeklyRatings,
  type LeaderboardEntry,
  type RawWeeklyRatingRow,
} from "@/lib/leaderboard/ranking"

type DbAggRow = {
  userId: string
  username: string
  ratingCount: bigint | number
  firstRatingAt: Date
}

async function fetchOptedInWeeklyAggregates(week: WeekBounds): Promise<RawWeeklyRatingRow[]> {
  // Only signed-in ratings (userId set). Unique (userId, actorId, movieId) means
  // edits do not create extra rows — COUNT is one per performance.
  const rows = await prisma.$queryRaw<DbAggRow[]>`
    SELECT
      u.id AS "userId",
      u.username AS username,
      COUNT(*)::bigint AS "ratingCount",
      MIN(r."createdAt") AS "firstRatingAt"
    FROM "Rating" r
    INNER JOIN "User" u ON u.id = r."userId"
    WHERE u."leaderboardOptIn" = true
      AND u.username IS NOT NULL
      AND r."userId" IS NOT NULL
      AND r."createdAt" >= ${week.start}
      AND r."createdAt" <= ${week.end}
    GROUP BY u.id, u.username
  `

  return rows.map((row) => ({
    userId: row.userId,
    username: row.username,
    ratingCount: Number(row.ratingCount),
    firstRatingAt: row.firstRatingAt,
  }))
}

export type WeeklyLeaderboardPayload = {
  weekStartKey: string
  weekStartIso: string
  weekEndIso: string
  timezone: string
  weeklyCap: number
  thisWeek: LeaderboardEntry[]
  lastWeek: LeaderboardEntry[]
  lastWeekStartKey: string
  me: LeaderboardEntry | null
  optedIn: boolean
}

export async function getWeeklyLeaderboard(params?: {
  viewerUserId?: string | null
  now?: Date
}): Promise<WeeklyLeaderboardPayload> {
  const now = params?.now ?? new Date()
  const thisWeekBounds = getIstanbulWeekBounds(now)
  const lastWeekBounds = getPreviousIstanbulWeekBounds(now)

  const [thisWeekRaw, lastWeekRaw, viewer] = await Promise.all([
    fetchOptedInWeeklyAggregates(thisWeekBounds),
    fetchOptedInWeeklyAggregates(lastWeekBounds),
    params?.viewerUserId
      ? prisma.user.findUnique({
          where: { id: params.viewerUserId },
          select: { leaderboardOptIn: true },
        })
      : Promise.resolve(null),
  ])

  const thisWeekAll = rankWeeklyRatings(thisWeekRaw, {
    cap: WEEKLY_RATING_CAP,
    limit: Number.MAX_SAFE_INTEGER,
  })
  const thisWeek = thisWeekAll.slice(0, LEADERBOARD_TOP_N)
  const lastWeek = rankWeeklyRatings(lastWeekRaw, {
    cap: WEEKLY_RATING_CAP,
    limit: LEADERBOARD_LAST_WEEK_TOP_N,
  })

  const optedIn = Boolean(viewer?.leaderboardOptIn)
  const me =
    optedIn && params?.viewerUserId
      ? findOwnRank(thisWeekAll, params.viewerUserId)
      : null

  return {
    weekStartKey: thisWeekBounds.weekStartKey,
    weekStartIso: thisWeekBounds.start.toISOString(),
    weekEndIso: thisWeekBounds.end.toISOString(),
    timezone: "Europe/Istanbul",
    weeklyCap: WEEKLY_RATING_CAP,
    thisWeek,
    lastWeek,
    lastWeekStartKey: lastWeekBounds.weekStartKey,
    me,
    optedIn,
  }
}

export async function setLeaderboardOptIn(
  userId: string,
  optIn: boolean,
): Promise<{ leaderboardOptIn: boolean }> {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { leaderboardOptIn: optIn },
    select: { leaderboardOptIn: true },
  })
  return updated
}
