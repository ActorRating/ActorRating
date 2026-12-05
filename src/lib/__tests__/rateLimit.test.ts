/**
 * @jest-environment node
 */

jest.mock("@/lib/prisma", () => ({
  prisma: {
    rateLimit: {
      aggregate: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}))

import { prisma } from "@/lib/prisma"
import { checkRatingSubmissionLimits } from "@/lib/rateLimit"

const aggregate = prisma.rateLimit.aggregate as jest.Mock
const upsert = prisma.rateLimit.upsert as jest.Mock

describe("checkRatingSubmissionLimits", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    aggregate.mockResolvedValue({ _sum: { count: 0 } })
    upsert.mockResolvedValue({})
  })

  it("keys signed-in burst and hourly limits by user id, not IP", async () => {
    const result = await checkRatingSubmissionLimits({
      ip: "203.0.113.10",
      userId: "user-abc",
    })

    expect(result.allowed).toBe(true)

    const keys = aggregate.mock.calls.map((call) => call[0].where.ip)
    const actions = aggregate.mock.calls.map((call) => call[0].where.action)

    expect(keys).toEqual(["user:user-abc", "user:user-abc"])
    expect(actions).toEqual(["rating", "ratingHourly"])
    expect(keys.some((key: string) => key.includes("203.0.113.10"))).toBe(false)

    const upsertKeys = upsert.mock.calls.map((call) => call[0].where.ip_action_windowStart.ip)
    expect(upsertKeys.every((key: string) => key === "user:user-abc")).toBe(true)
  })

  it("does not share signed-in quota across classmates on the same IP", async () => {
    await checkRatingSubmissionLimits({ ip: "198.51.100.1", userId: "alice" })
    await checkRatingSubmissionLimits({ ip: "198.51.100.1", userId: "bob" })

    const keys = aggregate.mock.calls.map((call) => call[0].where.ip)
    expect(keys.filter((key: string) => key === "user:alice")).toHaveLength(2)
    expect(keys.filter((key: string) => key === "user:bob")).toHaveLength(2)
    expect(keys.some((key: string) => key.startsWith("ip:"))).toBe(false)
  })

  it("blocks signed-in users at the hourly anti-bot ceiling (300)", async () => {
    aggregate
      .mockResolvedValueOnce({ _sum: { count: 10 } }) // burst under 60/10min
      .mockResolvedValueOnce({ _sum: { count: 300 } }) // hourly at ceiling

    const result = await checkRatingSubmissionLimits({
      ip: "203.0.113.10",
      userId: "user-abc",
    })

    expect(result.allowed).toBe(false)
    expect(upsert).toHaveBeenCalledTimes(1) // burst recorded; hourly rejected before upsert
  })

  it("blocks signed-in users at the 60-per-10-minute burst", async () => {
    aggregate.mockResolvedValueOnce({ _sum: { count: 60 } })

    const result = await checkRatingSubmissionLimits({
      ip: "203.0.113.10",
      userId: "user-abc",
    })

    expect(result.allowed).toBe(false)
    expect(aggregate).toHaveBeenCalledTimes(1)
    expect(upsert).not.toHaveBeenCalled()
  })

  it("keys guest limits by IP (and anon id for hourly)", async () => {
    const result = await checkRatingSubmissionLimits({
      ip: "198.51.100.50",
      anonId: "anon-xyz",
    })

    expect(result.allowed).toBe(true)

    const keys = aggregate.mock.calls.map((call) => call[0].where.ip)
    const actions = aggregate.mock.calls.map((call) => call[0].where.action)

    expect(keys).toEqual(["ip:198.51.100.50", "ip:198.51.100.50", "anon:anon-xyz"])
    expect(actions).toEqual(["rating", "ratingHourly", "ratingHourly"])
  })

  it("blocks guests at 60 submissions per 10 minutes by IP", async () => {
    aggregate.mockResolvedValueOnce({ _sum: { count: 60 } })

    const result = await checkRatingSubmissionLimits({
      ip: "198.51.100.50",
    })

    expect(result.allowed).toBe(false)
    expect(upsert).not.toHaveBeenCalled()
  })

  it("blocks guests at the hourly ceiling by IP", async () => {
    aggregate
      .mockResolvedValueOnce({ _sum: { count: 5 } }) // burst ok
      .mockResolvedValueOnce({ _sum: { count: 300 } }) // IP hourly blocked

    const result = await checkRatingSubmissionLimits({
      ip: "198.51.100.50",
    })

    expect(result.allowed).toBe(false)
  })
})
