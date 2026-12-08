/**
 * @jest-environment node
 */

import { NextRequest } from "next/server"

jest.mock("@/auth", () => ({
  auth: jest.fn(),
}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    plusReservation: {
      upsert: jest.fn(),
    },
  },
}))

jest.mock("@/lib/rateLimit", () => ({
  checkRateLimit: jest.fn(),
}))

jest.mock("@/lib/requestProtection", () => ({
  getClientIp: jest.fn(() => "127.0.0.1"),
}))

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { checkRateLimit } from "@/lib/rateLimit"
import { POST } from "../route"

const mockAuth = auth as jest.MockedFunction<typeof auth>
const mockCheckRateLimit = checkRateLimit as jest.MockedFunction<typeof checkRateLimit>
const mockUpsert = prisma.plusReservation.upsert as jest.Mock

function createRequest(body: unknown): NextRequest {
  return {
    json: async () => body,
  } as unknown as NextRequest
}

describe("POST /api/plus-reservations", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCheckRateLimit.mockResolvedValue({
      allowed: true,
      remaining: 9,
      resetTime: new Date(),
    })
    mockAuth.mockResolvedValue(null as never)
    mockUpsert.mockResolvedValue({
      id: "res-1",
      email: "a@b.com",
      userId: null,
      sourcePath: null,
      createdAt: new Date(),
    })
  })

  it("creates a reservation for a valid email", async () => {
    const res = await POST(
      createRequest({ email: "  A@B.com ", sourcePath: "/rate/goodfellas/robert-de-niro" }),
    )
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ success: true })
    expect(mockUpsert).toHaveBeenCalledWith({
      where: { email: "a@b.com" },
      create: {
        email: "a@b.com",
        userId: null,
        sourcePath: "/rate/goodfellas/robert-de-niro",
      },
      update: {},
    })
  })

  it("returns success for a duplicate email without leaking data", async () => {
    mockUpsert.mockResolvedValue({
      id: "existing",
      email: "a@b.com",
      userId: "other-user",
      sourcePath: "/rate/old",
      createdAt: new Date("2020-01-01"),
    })

    const res = await POST(createRequest({ email: "a@b.com" }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ success: true })
    expect(body).not.toHaveProperty("email")
    expect(body).not.toHaveProperty("userId")
    expect(body).not.toHaveProperty("id")
    expect(mockUpsert).toHaveBeenCalledTimes(1)
  })

  it("rejects an invalid email", async () => {
    const res = await POST(createRequest({ email: "not-an-email" }))
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({
      error: "Please enter a valid email address",
    })
    expect(mockUpsert).not.toHaveBeenCalled()
  })

  it("rejects an empty email", async () => {
    const res = await POST(createRequest({ email: "   " }))
    expect(res.status).toBe(400)
    expect(mockUpsert).not.toHaveBeenCalled()
  })

  it("attaches signed-in userId when present", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1", email: "a@b.com" } } as never)
    const res = await POST(createRequest({ email: "a@b.com" }))
    expect(res.status).toBe(200)
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ userId: "user-1" }),
      }),
    )
  })

  it("returns 429 when rate limited", async () => {
    mockCheckRateLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetTime: new Date(),
    })
    const res = await POST(createRequest({ email: "a@b.com" }))
    expect(res.status).toBe(429)
    expect(mockUpsert).not.toHaveBeenCalled()
  })
})
