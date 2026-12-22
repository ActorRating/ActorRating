/**
 * @jest-environment node
 */

import {
  STATS_METADATA_FALLBACK_DESCRIPTION,
  buildStatsMetadataDescription,
  formatIstanbulDate,
  resolveStatsMetadataDescription,
} from "@/lib/stats/stats-page-metadata"

describe("stats page metadata description", () => {
  it("formats the live as-of date in Istanbul and comma-separates counts", () => {
    expect(formatIstanbulDate("2026-12-21T22:30:00.000Z")).toBe(
      "22 December 2026",
    )
    expect(
      buildStatsMetadataDescription({
        generatedAt: "2026-12-21T22:30:00.000Z",
        signedInRatings: 1379,
        signedInRaters: 94,
      }),
    ).toBe(
      "As of 22 December 2026, ActorRating holds 1,379 signed-in ratings from 94 raters. Top-rated performances, criteria averages and method. Early data.",
    )
  })

  it("falls back without stale hardcoded numbers when stats loading throws", async () => {
    const description = await resolveStatsMetadataDescription(async () => {
      throw new Error("db unavailable")
    })
    expect(description).toBe(STATS_METADATA_FALLBACK_DESCRIPTION)
    expect(description).not.toMatch(/\d/)
    expect(description).not.toContain("8 December 2026")
    expect(description).not.toContain("1,350")
  })
})
