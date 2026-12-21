import "server-only"
import { Prisma } from "@prisma/client"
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

export type LeaderboardSpotlight = {
  actorImageUrl: string | null
  moviePosterUrl: string | null
  actorName: string | null
  movieTitle: string | null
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
  /** Most recent rated performance that week, for a headshot / poster. */
  thisWeekSpotlights: Record<string, LeaderboardSpotlight>
  lastWeekSpotlights: Record<string, LeaderboardSpotlight>
}

async function fetchWeekSpotlights(
  userIds: string[],
  week: WeekBounds,
): Promise<Record<string, LeaderboardSpotlight>> {
  if (userIds.length === 0) return {}
  const rows = await prisma.$queryRaw<
    Array<{
      userId: string
      actorImageUrl: string | null
      moviePosterUrl: string | null
      actorName: string | null
      movieTitle: string | null
    }>
  >`
    SELECT DISTINCT ON (r."userId")
      r."userId" AS "userId",
      a."imageUrl" AS "actorImageUrl",
      m."posterUrl" AS "moviePosterUrl",
      a.name AS "actorName",
      m.title AS "movieTitle"
    FROM "Rating" r
    INNER JOIN "Actor" a ON a.id = r."actorId"
    INNER JOIN "Movie" m ON m.id = r."movieId"
    WHERE r."userId" IN (${Prisma.join(userIds)})
      AND r."createdAt" >= ${week.start}
      AND r."createdAt" <= ${week.end}
    ORDER BY r."userId", r."createdAt" DESC
  `
  const out: Record<string, LeaderboardSpotlight> = {}
  for (const row of rows) {
    out[row.userId] = {
      actorImageUrl: row.actorImageUrl,
      moviePosterUrl: row.moviePosterUrl,
      actorName: row.actorName,
      movieTitle: row.movieTitle,
    }
  }
  return out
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

  const thisWeekIds = [
    ...new Set([
      ...thisWeek.map((row) => row.userId),
      ...(me ? [me.userId] : []),
    ]),
  ]
  const lastWeekIds = lastWeek.map((row) => row.userId)
  const [thisWeekSpotlights, lastWeekSpotlights] = await Promise.all([
    fetchWeekSpotlights(thisWeekIds, thisWeekBounds),
    fetchWeekSpotlights(lastWeekIds, lastWeekBounds),
  ])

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
    thisWeekSpotlights,
    lastWeekSpotlights,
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
