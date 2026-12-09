/**
 * @jest-environment node
 */

import { enrichAwardsNominees } from "@/lib/awards/load-nominee-scores"
import type { AwardsNominee } from "@/lib/awards/types"

const NOM: AwardsNominee = {
  actorName: "Matt Damon",
  actorSlug: "matt-damon",
  filmTitle: "The Odyssey",
  movieSlug: "the-odyssey-2026",
}

function dims(all: number) {
  return {
    emotionalRangeDepth: all,
    characterBelievability: all,
    technicalSkill: all,
    screenPresence: all,
    chemistryInteraction: all,
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
  }
}

function prismaMock(opts: {
  actor?: { id: string } | null
  movie?: { id: string } | null
  ratings?: ReturnType<typeof dims>[]
  ratingError?: Error
}) {
  return {
    actor: {
      findFirst: jest.fn().mockResolvedValue(opts.actor ?? null),
    },
    movie: {
      findFirst: jest.fn().mockResolvedValue(opts.movie ?? null),
    },
    rating: {
      findMany: opts.ratingError
        ? jest.fn().mockRejectedValue(opts.ratingError)
        : jest.fn().mockResolvedValue(opts.ratings ?? []),
    },
    performance: {
      findFirst: jest.fn(),
    },
  }
}

describe("enrichAwardsNominees", () => {
  it("loads signed-in ratings by actorId and movieId", async () => {
    const prisma = prismaMock({
      actor: { id: "actor-1" },
      movie: { id: "movie-1" },
      ratings: [dims(80), dims(80), dims(80)],
    })

    const [row] = await enrichAwardsNominees(prisma as never, [NOM])

    expect(prisma.performance.findFirst).not.toHaveBeenCalled()
    expect(prisma.rating.findMany).toHaveBeenCalledWith({
      where: {
        actorId: "actor-1",
        movieId: "movie-1",
        userId: { not: null },
      },
      select: {
        emotionalRangeDepth: true,
        characterBelievability: true,
        technicalSkill: true,
        screenPresence: true,
        chemistryInteraction: true,
        updatedAt: true,
      },
    })
    expect(row.ratePath).toBe("/rate/the-odyssey-2026/matt-damon")
    expect(row.signedInCount).toBe(3)
    expect(row.communityAvg10).toBe(8)
    expect(row.scoreLabel).toBe("8/10 · 3 signed-in")
  })

  it("does not throw when the rating query fails", async () => {
    const prisma = prismaMock({
      actor: { id: "actor-1" },
      movie: { id: "movie-1" },
      ratingError: new Error("Unknown argument performanceId"),
    })

    const [row] = await enrichAwardsNominees(prisma as never, [NOM])

    expect(row.ratePath).toBeNull()
    expect(row.signedInCount).toBe(0)
    expect(row.communityAvg10).toBeNull()
    expect(row.scoreLabel).toBe("Not enough signed-in ratings yet")
  })

  it("leaves catalog links pending when the actor or movie row is missing", async () => {
    const prisma = prismaMock({ actor: null, movie: null })
    const [row] = await enrichAwardsNominees(prisma as never, [NOM])
    expect(prisma.rating.findMany).not.toHaveBeenCalled()
    expect(row.scoreLabel).toBe("Catalog page pending")
    expect(row.ratePath).toBeNull()
  })
})
