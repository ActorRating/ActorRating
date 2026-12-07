/**
 * @jest-environment node
 */

import {
  computeCommunityStatsFromRatings,
  getCommunityStatsForPair,
  MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE,
} from "@/lib/ratings/community-stats"

function dims(all: number, updatedAt?: string) {
  return {
    emotionalRangeDepth: all,
    characterBelievability: all,
    technicalSkill: all,
    screenPresence: all,
    chemistryInteraction: all,
    ...(updatedAt ? { updatedAt } : {}),
  }
}

describe("computeCommunityStatsFromRatings (rate-page bubble parity)", () => {
  it("returns empty shape with lastUpdated null and no dimensions when empty", () => {
    const result = computeCommunityStatsFromRatings([])
    expect(result).toEqual({ avg10: null, count: 0, lastUpdated: null })
    expect("dimensions" in result).toBe(false)
  })

  it("never fabricates a score from empty input", () => {
    const result = computeCommunityStatsFromRatings([])
    expect(result.avg10).toBeNull()
    expect(result.count).toBe(0)
    expect(result.lastUpdated).toBeNull()
  })

  it("averages five dimensions then scales to 0–10", () => {
    // One rating: all 80 → avg100=80 → avg10=8.0
    const result = computeCommunityStatsFromRatings([
      dims(80, "2026-01-02T00:00:00.000Z"),
    ])
    expect(result.count).toBe(1)
    expect(result.avg10).toBe(8.0)
    expect(result.lastUpdated).toBe("2026-01-02T00:00:00.000Z")
    if ("dimensions" in result) {
      expect(result.dimensions.emotionalRangeDepth).toBe(8.0)
      expect(result.dimensions.technicalSkill).toBe(8.0)
    }
  })

  it("means across multiple ratings and tracks latest updatedAt", () => {
    // 100 and 60 → per-rating means 100, 60 → avg100=80 → 8.0
    const result = computeCommunityStatsFromRatings([
      dims(100, "2026-01-01T00:00:00.000Z"),
      dims(60, "2026-03-15T12:00:00.000Z"),
    ])
    expect(result.count).toBe(2)
    expect(result.avg10).toBe(8.0)
    expect(result.lastUpdated).toBe("2026-03-15T12:00:00.000Z")
  })
})

describe("MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE", () => {
  it("requires three signed-in ratings before exposing a public score", () => {
    expect(MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE).toBe(3)
  })
})

describe("getCommunityStatsForPair", () => {
  it("matches computeCommunityStatsFromRatings for the same rows (API parity)", async () => {
    const rows = [
      dims(90, "2026-02-01T00:00:00.000Z"),
      dims(70, "2026-02-10T00:00:00.000Z"),
    ]
    const expected = computeCommunityStatsFromRatings(rows)

    const prisma = {
      rating: {
        findMany: jest.fn().mockResolvedValue(rows),
      },
    }

    const result = await getCommunityStatsForPair(
      prisma as never,
      "actor-1",
      "movie-1",
    )

    expect(prisma.rating.findMany).toHaveBeenCalledWith({
      where: { actorId: "actor-1", movieId: "movie-1", userId: { not: null } },
      select: {
        emotionalRangeDepth: true,
        characterBelievability: true,
        technicalSkill: true,
        screenPresence: true,
        chemistryInteraction: true,
        updatedAt: true,
      },
    })
    expect(result).toEqual(expected)
  })

  it("returns empty shape when prisma finds no signed-in ratings", async () => {
    const prisma = {
      rating: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    }
    const result = await getCommunityStatsForPair(
      prisma as never,
      "a",
      "m",
    )
    expect(result).toEqual({ avg10: null, count: 0, lastUpdated: null })
  })
})
