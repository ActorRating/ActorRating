/**
 * @jest-environment node
 */

import { NextRequest } from "next/server"

jest.mock("@/auth", () => ({
  auth: jest.fn(),
}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    feedbackOrder: {
      create: jest.fn(),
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
const mockCreate = prisma.feedbackOrder.create as jest.Mock

function createRequest(body: unknown): NextRequest {
  return {
    json: async () => body,
  } as unknown as NextRequest
}

const validBody = {
  email: "  Actor@Example.com ",
  name: "Ada",
  clipUrl: "https://youtube.com/watch?v=abc123",
  roleNotes: "Audition for lead",
  consent: true,
}

describe("POST /api/feedback-orders", () => {
  const prevCheckout = process.env.FEEDBACK_CHECKOUT_URL

  beforeEach(() => {
    jest.clearAllMocks()
    delete process.env.FEEDBACK_CHECKOUT_URL
    mockCheckRateLimit.mockResolvedValue({
      allowed: true,
      remaining: 7,
      resetTime: new Date(),
    })
    mockAuth.mockResolvedValue(null as never)
    mockCreate.mockResolvedValue({ id: "ord_1" })
  })

  afterAll(() => {
    if (prevCheckout === undefined) delete process.env.FEEDBACK_CHECKOUT_URL
    else process.env.FEEDBACK_CHECKOUT_URL = prevCheckout
  })

  it("creates a pending order and returns checkoutUnavailable when env is missing", async () => {
    const res = await POST(createRequest(validBody))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({
      success: true,
      orderId: "ord_1",
      checkoutAvailable: false,
      message: "Checkout opening soon",
    })
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "actor@example.com",
          name: "Ada",
          clipUrl: "https://youtube.com/watch?v=abc123",
          roleNotes: "Audition for lead",
          status: "PENDING",
          userId: null,
        }),
      }),
    )
  })

  it("returns a Stripe Payment Link URL with client_reference_id and prefilled_email", async () => {
    process.env.FEEDBACK_CHECKOUT_URL = "https://buy.stripe.com/test_abc"
    const res = await POST(createRequest(validBody))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.checkoutAvailable).toBe(true)
    expect(body.checkoutUrl).toContain("https://buy.stripe.com/test_abc")
    expect(body.checkoutUrl).toContain("client_reference_id=ord_1")
    expect(body.checkoutUrl).toContain("prefilled_email=actor%40example.com")
  })

  it("appends ref= for non-Stripe checkout hosts", async () => {
    process.env.FEEDBACK_CHECKOUT_URL = "https://checkout.example.com/pay"
    const res = await POST(createRequest(validBody))
    const body = await res.json()
    expect(body.checkoutAvailable).toBe(true)
    expect(body.checkoutUrl).toBe("https://checkout.example.com/pay?ref=ord_1")
  })

  it("rejects missing consent", async () => {
    const res = await POST(createRequest({ ...validBody, consent: false }))
    expect(res.status).toBe(400)
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it("rejects invalid email", async () => {
    const res = await POST(createRequest({ ...validBody, email: "nope" }))
    expect(res.status).toBe(400)
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it("rejects invalid clip URL", async () => {
    const res = await POST(createRequest({ ...validBody, clipUrl: "not-a-url" }))
    expect(res.status).toBe(400)
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it("attaches signed-in userId when present", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-9", email: "a@b.com" } } as never)
    const res = await POST(createRequest(validBody))
    expect(res.status).toBe(200)
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user-9" }),
      }),
    )
  })

  it("returns 429 when rate limited", async () => {
    mockCheckRateLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetTime: new Date(),
    })
    const res = await POST(createRequest(validBody))
    expect(res.status).toBe(429)
    expect(mockCreate).not.toHaveBeenCalled()
  })
})
