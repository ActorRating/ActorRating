/**
 * @jest-environment node
 */

import crypto from "node:crypto"
import { NextRequest } from "next/server"

jest.mock("@/lib/prisma", () => ({
  prisma: {
    feedbackOrder: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}))

import { prisma } from "@/lib/prisma"
import { POST } from "../route"

const mockFindUnique = prisma.feedbackOrder.findUnique as jest.Mock
const mockUpdate = prisma.feedbackOrder.update as jest.Mock

const SECRET = "whsec_test_secret_feedback"

function signBody(rawBody: string, secret: string, timestamp = Math.floor(Date.now() / 1000)) {
  const signedPayload = `${timestamp}.${rawBody}`
  const v1 = crypto.createHmac("sha256", secret).update(signedPayload, "utf8").digest("hex")
  return { header: `t=${timestamp},v1=${v1}`, timestamp }
}

function createRequest(rawBody: string, signature: string | null): NextRequest {
  return {
    text: async () => rawBody,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "stripe-signature" ? signature : null,
    },
  } as unknown as NextRequest
}

describe("POST /api/feedback/stripe-webhook", () => {
  const prevSecret = process.env.STRIPE_WEBHOOK_SECRET

  beforeEach(() => {
    jest.clearAllMocks()
    process.env.STRIPE_WEBHOOK_SECRET = SECRET
    mockFindUnique.mockResolvedValue({
      id: "ord_1",
      status: "PENDING",
      checkoutSessionId: null,
    })
    mockUpdate.mockResolvedValue({})
  })

  afterAll(() => {
    if (prevSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET
    else process.env.STRIPE_WEBHOOK_SECRET = prevSecret
  })

  it("returns 503 when webhook secret is missing", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET
    const res = await POST(createRequest("{}", "t=1,v1=abc"))
    expect(res.status).toBe(503)
  })

  it("rejects invalid signatures", async () => {
    const raw = JSON.stringify({ type: "checkout.session.completed" })
    const res = await POST(createRequest(raw, "t=1700000000,v1=deadbeef"))
    expect(res.status).toBe(400)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it("marks the order paid on checkout.session.completed", async () => {
    const raw = JSON.stringify({
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_123",
          client_reference_id: "ord_1",
          payment_status: "paid",
          customer_details: { email: "a@b.com" },
        },
      },
    })
    const { header } = signBody(raw, SECRET)
    const res = await POST(createRequest(raw, header))
    expect(res.status).toBe(200)
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "ord_1" },
      data: {
        status: "PAID",
        paidAt: expect.any(Date),
        checkoutSessionId: "cs_test_123",
      },
    })
  })

  it("is idempotent when already PAID", async () => {
    mockFindUnique.mockResolvedValue({
      id: "ord_1",
      status: "PAID",
      checkoutSessionId: "cs_old",
    })
    const raw = JSON.stringify({
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_123",
          client_reference_id: "ord_1",
        },
      },
    })
    const { header } = signBody(raw, SECRET)
    const res = await POST(createRequest(raw, header))
    expect(res.status).toBe(200)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it("acknowledges unrelated event types without updating", async () => {
    const raw = JSON.stringify({ type: "customer.created", data: { object: {} } })
    const { header } = signBody(raw, SECRET)
    const res = await POST(createRequest(raw, header))
    expect(res.status).toBe(200)
    expect(mockUpdate).not.toHaveBeenCalled()
  })
})
