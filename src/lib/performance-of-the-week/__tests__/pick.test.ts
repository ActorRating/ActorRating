import {
  cacheTtlSecondsUntil,
  isValidWeekStartKey,
  stableIndexFromWeekKey,
} from "@/lib/performance-of-the-week/pick"

describe("performance-of-the-week pick helpers", () => {
  it("returns a stable index for the same week key", () => {
    const a = stableIndexFromWeekKey("2026-11-30", 20)
    const b = stableIndexFromWeekKey("2026-11-30", 20)
    expect(a).toBe(b)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThan(20)
  })

  it("varies across different weeks", () => {
    const indexes = new Set(
      ["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"].map(
        (k) => stableIndexFromWeekKey(k, 20),
      ),
    )
    expect(indexes.size).toBeGreaterThan(1)
  })

  it("handles empty candidate pools", () => {
    expect(stableIndexFromWeekKey("2026-11-30", 0)).toBe(0)
  })

  it("validates weekStartKey format", () => {
    expect(isValidWeekStartKey("2026-11-30")).toBe(true)
    expect(isValidWeekStartKey("2026-13-01")).toBe(false)
    expect(isValidWeekStartKey("11-30-2026")).toBe(false)
    expect(isValidWeekStartKey("")).toBe(false)
  })

  it("clamps cache TTL to remaining week time", () => {
    const weekEnd = new Date("2026-12-06T20:59:59.999Z")
    const mid = new Date("2026-12-02T15:00:00.000Z")
    const ttl = cacheTtlSecondsUntil(weekEnd, mid, 7 * 24 * 60 * 60)
    expect(ttl).toBeGreaterThan(60)
    expect(ttl).toBeLessThanOrEqual(7 * 24 * 60 * 60)

    const past = cacheTtlSecondsUntil(weekEnd, new Date("2026-12-07T00:00:00.000Z"), 3600)
    expect(past).toBe(60)
  })
})
