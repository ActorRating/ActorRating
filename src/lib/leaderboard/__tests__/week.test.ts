import {
  getIstanbulWeekBounds,
  getPreviousIstanbulWeekBounds,
  isWithinWeek,
  zonedCivilToUtc,
} from "@/lib/leaderboard/week"

describe("Europe/Istanbul week boundaries", () => {
  it("starts Monday 00:00 and ends Sunday 23:59:59.999 Istanbul time", () => {
    // Wednesday 2026-12-02 15:00 UTC ≈ Wednesday afternoon in Istanbul (UTC+3)
    const midweek = new Date("2026-12-02T15:00:00.000Z")
    const week = getIstanbulWeekBounds(midweek)

    expect(week.weekStartKey).toBe("2026-11-30") // Monday
    expect(week.start.toISOString()).toBe("2026-11-29T21:00:00.000Z") // Mon 00:00 TRT = Sun 21:00 UTC
    expect(week.end.toISOString()).toBe("2026-12-06T20:59:59.999Z") // Sun 23:59:59.999 TRT

    expect(isWithinWeek(new Date("2026-11-29T21:00:00.000Z"), week)).toBe(true)
    expect(isWithinWeek(new Date("2026-11-29T20:59:59.999Z"), week)).toBe(false)
    expect(isWithinWeek(new Date("2026-12-06T20:59:59.999Z"), week)).toBe(true)
    expect(isWithinWeek(new Date("2026-12-06T21:00:00.000Z"), week)).toBe(false)
  })

  it("treats Sunday evening Istanbul as still the same week", () => {
    // Sunday 2026-12-06 22:00 Istanbul = 19:00 UTC
    const sundayEvening = new Date("2026-12-06T19:00:00.000Z")
    const week = getIstanbulWeekBounds(sundayEvening)
    expect(week.weekStartKey).toBe("2026-11-30")
  })

  it("rolls to the next Monday at Istanbul midnight", () => {
    const justBefore = new Date("2026-12-06T20:59:59.999Z")
    const justAfter = new Date("2026-12-06T21:00:00.000Z")
    expect(getIstanbulWeekBounds(justBefore).weekStartKey).toBe("2026-11-30")
    expect(getIstanbulWeekBounds(justAfter).weekStartKey).toBe("2026-12-07")
  })

  it("returns the previous Mon–Sun week", () => {
    const midweek = new Date("2026-12-02T15:00:00.000Z")
    const prev = getPreviousIstanbulWeekBounds(midweek)
    expect(prev.weekStartKey).toBe("2026-11-23")
    expect(prev.end.getTime()).toBeLessThan(getIstanbulWeekBounds(midweek).start.getTime())
  })

  it("converts Istanbul civil times to UTC (winter offset +3)", () => {
    const utc = zonedCivilToUtc(2026, 1, 5, 0, 0, 0, 0, "Europe/Istanbul")
    expect(utc.toISOString()).toBe("2026-01-04T21:00:00.000Z")
  })
})
