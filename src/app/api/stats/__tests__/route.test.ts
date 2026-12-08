/**
 * @jest-environment node
 */

jest.mock("@/lib/prisma", () => ({
  prisma: {},
}))

jest.mock("@/lib/stats/public-stats", () => ({
  getPublicStats: jest.fn(),
}))

import { getPublicStats } from "@/lib/stats/public-stats"
import { GET, PUBLIC_STATS_S_MAXAGE_SECONDS } from "@/app/api/stats/route"

const getPublicStatsMock = getPublicStats as jest.MockedFunction<typeof getPublicStats>

describe("GET /api/stats", () => {
  beforeEach(() => {
    getPublicStatsMock.mockReset()
  })

  it("returns aggregates with a 5-minute s-maxage cache header", async () => {
    getPublicStatsMock.mockResolvedValue({
      totalSignedInRatings: 1,
      distinctSignedInRaters: 1,
      topPerformances: [],
      mostRatedPerformances: [],
      criteriaAverages: [],
      ratingsLast30Days: 0,
      newRatersLast30Days: 0,
      generatedAt: "2026-12-08T12:00:00.000Z",
    })

    const res = await GET()
    expect(res.status).toBe(200)
    expect(PUBLIC_STATS_S_MAXAGE_SECONDS).toBe(300)
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=300")
    expect(res.headers.get("Cache-Control")).toContain("public")
    const body = await res.json()
    expect(body.totalSignedInRatings).toBe(1)
    expect(body).not.toHaveProperty("email")
    expect(getPublicStatsMock).toHaveBeenCalledTimes(1)
  })

  it("returns 500 when aggregation fails", async () => {
    getPublicStatsMock.mockRejectedValue(new Error("db down"))
    const res = await GET()
    expect(res.status).toBe(500)
    await expect(res.json()).resolves.toEqual({ error: "Failed to fetch stats" })
  })
})
