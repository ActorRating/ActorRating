/**
 * @jest-environment node
 */

import { NextRequest } from "next/server"
import { POST } from "../route"

jest.mock("@/auth", () => ({
  auth: jest.fn(),
}))

jest.mock("@/lib/auth/resolveUser", () => ({
  resolveUser: jest.fn(),
}))

jest.mock("@/lib/rating-onboarding", () => ({
  markRatingOnboardingDone: jest.fn(),
}))

import { auth } from "@/auth"
import { resolveUser } from "@/lib/auth/resolveUser"
import { markRatingOnboardingDone } from "@/lib/rating-onboarding"

const mockAuth = auth as jest.MockedFunction<typeof auth>
const mockResolveUser = resolveUser as jest.MockedFunction<typeof resolveUser>
const mockMarkDone = markRatingOnboardingDone as jest.MockedFunction<
  typeof markRatingOnboardingDone
>

function createRequest(body: unknown = { skipped: true }): NextRequest {
  return {
    json: async () => body,
  } as unknown as NextRequest
}

describe("POST /api/onboarding/rating", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("returns 401 when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null as never)
    mockResolveUser.mockResolvedValue({ status: "unauthenticated" })

    const res = await POST(createRequest())
    expect(res.status).toBe(401)
    expect(mockMarkDone).not.toHaveBeenCalled()
  })

  it("marks onboarding done for authenticated users", async () => {
    mockAuth.mockResolvedValue({ user: { email: "a@b.com" } } as never)
    mockResolveUser.mockResolvedValue({
      status: "authenticated",
      needsOnboarding: false,
      user: {
        id: "user-1",
        email: "a@b.com",
        name: null,
        username: "arie",
        onboardingCompleted: true,
        termsAcceptedAt: new Date(),
      },
    })
    mockMarkDone.mockResolvedValue(undefined)

    const res = await POST(createRequest({ skipped: false }))
    expect(res.status).toBe(200)
    expect(mockMarkDone).toHaveBeenCalledWith("user-1")
    await expect(res.json()).resolves.toEqual({ success: true })
  })
})
