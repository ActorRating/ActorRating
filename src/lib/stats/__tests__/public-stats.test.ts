/**
 * @jest-environment node
 */

import {
  getPublicStats,
  PUBLIC_STATS_MOST_RATED_LIMIT,
  PUBLIC_STATS_TOP_LIMIT,
  PUBLIC_STATS_WINDOW_DAYS,
} from "@/lib/stats/public-stats"
import { COMMUNITY_CRITERION_LABELS } from "@/lib/ratings/community-stats"

describe("getPublicStats", () => {
  it("aggregates signed-in-only totals, top performances, criteria, and 30-day window", async () => {
    const now = new Date("2026-12-08T12:00:00.000Z")
    const prisma = {
      rating: {
        count: jest
          .fn()
          .mockResolvedValueOnce(42) // totalSignedInRatings
          .mockResolvedValueOnce(7), // ratingsLast30Days
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ count: 3 }]) // distinctSignedInRaters
        .mockResolvedValueOnce([{ count: 2 }]) // newRatersLast30Days
        .mockResolvedValueOnce([
          {
            emotionalRangeDepth: 81,
            characterBelievability: 79,
            technicalSkill: 77,
            screenPresence: 83,
            chemistryInteraction: 75,
          },
        ])
        .mockResolvedValueOnce([
          {
            actorName: "Anne Hathaway",
            actorSlug: "anne-hathaway",
            movieTitle: "The Odyssey",
            movieSlug: "the-odyssey-2026",
            movieYear: 2026,
            character: "Penelope",
            avgScore: 77,
            signedInCount: 5,
          },
        ])
        .mockResolvedValueOnce([
          {
            actorName: "Cillian Murphy",
            actorSlug: "cillian-murphy",
            movieTitle: "Oppenheimer",
            movieSlug: "oppenheimer-2023",
            movieYear: 2023,
            character: "J. Robert Oppenheimer",
            avgScore: 89,
            signedInCount: 24,
          },
        ]),
    }

    const stats = await getPublicStats(prisma as never, now)

    expect(stats.totalSignedInRatings).toBe(42)
    expect(stats.distinctSignedInRaters).toBe(3)
    expect(stats.ratingsLast30Days).toBe(7)
    expect(stats.newRatersLast30Days).toBe(2)
    expect(stats.generatedAt).toBe(now.toISOString())
    expect(PUBLIC_STATS_WINDOW_DAYS).toBe(30)
    expect(PUBLIC_STATS_TOP_LIMIT).toBe(10)
    expect(PUBLIC_STATS_MOST_RATED_LIMIT).toBe(5)

    expect(stats.topPerformances).toEqual([
      {
        actorName: "Anne Hathaway",
        actorSlug: "anne-hathaway",
        movieTitle: "The Odyssey",
        movieSlug: "the-odyssey-2026",
        movieYear: 2026,
        character: "Penelope",
        score: 7.7,
        signedInCount: 5,
      },
    ])

    expect(stats.mostRatedPerformances).toEqual([
      {
        actorName: "Cillian Murphy",
        actorSlug: "cillian-murphy",
        movieTitle: "Oppenheimer",
        movieSlug: "oppenheimer-2023",
        movieYear: 2023,
        character: "J. Robert Oppenheimer",
        score: 8.9,
        signedInCount: 24,
      },
    ])

    expect(stats.criteriaAverages).toEqual([
      {
        field: "emotionalRangeDepth",
        label: COMMUNITY_CRITERION_LABELS.emotionalRangeDepth,
        average10: 8.1,
      },
      {
        field: "characterBelievability",
        label: COMMUNITY_CRITERION_LABELS.characterBelievability,
        average10: 7.9,
      },
      {
        field: "technicalSkill",
        label: COMMUNITY_CRITERION_LABELS.technicalSkill,
        average10: 7.7,
      },
      {
        field: "screenPresence",
        label: COMMUNITY_CRITERION_LABELS.screenPresence,
        average10: 8.3,
      },
      {
        field: "chemistryInteraction",
        label: COMMUNITY_CRITERION_LABELS.chemistryInteraction,
        average10: 7.5,
      },
    ])

    expect(JSON.stringify(stats)).not.toMatch(/email/i)
    expect(stats).not.toHaveProperty("users")

    expect(prisma.rating.count).toHaveBeenCalledWith({
      where: { userId: { not: null } },
    })
  })

  it("coerces Prisma Decimal/string AVG values so criteriaAverages are not null", async () => {
    const now = new Date("2026-12-08T12:00:00.000Z")
    // Simulate node-pg / Prisma $queryRaw AVG payloads (often string or Decimal-like).
    const decimalish = (n: number) => ({ toString: () => String(n), valueOf: () => n })
    const prisma = {
      rating: {
        count: jest.fn().mockResolvedValueOnce(10).mockResolvedValueOnce(1),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ count: 2 }])
        .mockResolvedValueOnce([{ count: 0 }])
        .mockResolvedValueOnce([
          {
            emotionalRangeDepth: "81.0",
            characterBelievability: decimalish(79),
            technicalSkill: "77",
            screenPresence: decimalish(83),
            chemistryInteraction: "75",
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]),
    }

    const stats = await getPublicStats(prisma as never, now)

    expect(stats.criteriaAverages.map((c) => c.average10)).toEqual([
      8.1,
      7.9,
      7.7,
      8.3,
      7.5,
    ])
  })
})
