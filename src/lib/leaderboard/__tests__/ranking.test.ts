import { WEEKLY_RATING_CAP } from "@/lib/leaderboard/constants"
import {
  findOwnRank,
  rankOptedInWeeklyRatings,
  rankWeeklyRatings,
} from "@/lib/leaderboard/ranking"

describe("weekly leaderboard ranking", () => {
  const rows = [
    {
      userId: "a",
      username: "alice",
      ratingCount: 12,
      firstRatingAt: new Date("2026-12-01T10:00:00.000Z"),
    },
    {
      userId: "b",
      username: "bob",
      ratingCount: 12,
      firstRatingAt: new Date("2026-12-01T09:00:00.000Z"),
    },
    {
      userId: "c",
      username: "cara",
      ratingCount: 80,
      firstRatingAt: new Date("2026-12-01T08:00:00.000Z"),
    },
    {
      userId: "d",
      username: "dana",
      ratingCount: 3,
      firstRatingAt: new Date("2026-12-02T08:00:00.000Z"),
    },
  ]

  it("filters to opted-in users only", () => {
    const optedIn = new Set(["a", "d"])
    const ranked = rankOptedInWeeklyRatings(rows, optedIn, { limit: 20 })
    expect(ranked.map((r) => r.username)).toEqual(["alice", "dana"])
    expect(ranked[0]?.rank).toBe(1)
    expect(ranked[1]?.rank).toBe(2)
  })

  it("caps counted ratings at 50", () => {
    expect(WEEKLY_RATING_CAP).toBe(50)
    const ranked = rankWeeklyRatings(rows, { limit: 10 })
    const cara = ranked.find((r) => r.username === "cara")
    expect(cara?.count).toBe(50)
  })

  it("tiebreaks by earliest first rating in the week", () => {
    const ranked = rankWeeklyRatings(
      rows.filter((r) => r.ratingCount === 12),
      { limit: 10 },
    )
    expect(ranked.map((r) => r.username)).toEqual(["bob", "alice"])
  })

  it("returns own rank outside the truncated top N", () => {
    const all = rankWeeklyRatings(rows, { limit: Number.MAX_SAFE_INTEGER })
    const top2 = all.slice(0, 2)
    expect(top2).toHaveLength(2)
    const me = findOwnRank(all, "d")
    expect(me).toEqual({
      rank: 4,
      userId: "d",
      username: "dana",
      count: 3,
    })
    expect(top2.some((r) => r.userId === "d")).toBe(false)
  })

  it("excludes zero-count rows", () => {
    const ranked = rankWeeklyRatings(
      [
        ...rows,
        {
          userId: "z",
          username: "zero",
          ratingCount: 0,
          firstRatingAt: new Date("2026-12-01T07:00:00.000Z"),
        },
      ],
      { limit: 20 },
    )
    expect(ranked.some((r) => r.username === "zero")).toBe(false)
  })
})
