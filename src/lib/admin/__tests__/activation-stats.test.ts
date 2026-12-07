/**
 * @jest-environment node
 */

import {
  aggregateActivationStats,
  parseActivationLookbackDays,
} from "@/lib/admin/activation-stats"
import {
  DIRECT_UNKNOWN_SOURCE,
  PRE_TRACKING_SOURCE,
} from "@/lib/tracking/signup-attribution"

const since = new Date("2026-11-07T00:00:00.000Z")
const until = new Date("2026-12-07T00:00:00.000Z")

describe("parseActivationLookbackDays", () => {
  it("defaults and accepts common windows", () => {
    expect(parseActivationLookbackDays(undefined)).toBe(30)
    expect(parseActivationLookbackDays("7")).toBe(7)
    expect(parseActivationLookbackDays("90")).toBe(90)
    expect(parseActivationLookbackDays("999")).toBe(30)
  })
})

describe("aggregateActivationStats", () => {
  it("counts first rating within 48h and groups by source fallback", () => {
    const signup = new Date("2026-12-01T12:00:00.000Z")
    const stats = aggregateActivationStats({
      lookbackDays: 30,
      since,
      until,
      users: [
        {
          createdAt: signup,
          signupAttributionCapturedAt: null,
          signupUtmSource: null,
          signupReferralCode: null,
          signupReferrerDomain: null,
          firstRatingAt: new Date("2026-12-01T13:00:00.000Z"),
        },
        {
          createdAt: signup,
          signupAttributionCapturedAt: signup,
          signupUtmSource: "x",
          signupReferralCode: null,
          signupReferrerDomain: null,
          firstRatingAt: new Date("2026-12-01T20:00:00.000Z"),
        },
        {
          createdAt: signup,
          signupAttributionCapturedAt: signup,
          signupUtmSource: "x",
          signupReferralCode: null,
          signupReferrerDomain: null,
          firstRatingAt: new Date("2026-12-05T12:00:00.000Z"),
        },
        {
          createdAt: signup,
          signupAttributionCapturedAt: signup,
          signupUtmSource: null,
          signupReferralCode: "friend01",
          signupReferrerDomain: "t.co",
          firstRatingAt: null,
        },
        {
          createdAt: signup,
          signupAttributionCapturedAt: signup,
          signupUtmSource: null,
          signupReferralCode: null,
          signupReferrerDomain: null,
          firstRatingAt: new Date("2026-12-01T14:00:00.000Z"),
        },
      ],
    })

    expect(stats.totalSignups).toBe(5)
    expect(stats.totalActivated).toBe(3)
    expect(stats.overallActivationRate).toBe(60)

    const bySource = Object.fromEntries(
      stats.bySource.map((r) => [r.source, r]),
    )
    expect(bySource.x).toMatchObject({
      signups: 2,
      activated: 1,
      activationRate: 50,
    })
    expect(bySource["ref:friend01"]).toMatchObject({
      signups: 1,
      activated: 0,
      activationRate: 0,
    })
    expect(bySource[DIRECT_UNKNOWN_SOURCE]).toMatchObject({
      signups: 1,
      activated: 1,
      activationRate: 100,
    })
    expect(bySource[PRE_TRACKING_SOURCE]).toMatchObject({
      signups: 1,
      activated: 1,
      activationRate: 100,
    })
  })
})
