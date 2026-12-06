/**
 * @jest-environment node
 */

import { NextRequest } from "next/server"
import { REF_COOKIE } from "@/lib/referral/constants"

jest.mock("@/lib/referral/service", () => ({
  findInviterIdByCode: jest.fn(),
}))

import { GET } from "../route"
import { findInviterIdByCode } from "@/lib/referral/service"

const mockFindInviterIdByCode = findInviterIdByCode as jest.MockedFunction<
  typeof findInviterIdByCode
>

describe("GET /i/[code]", () => {
  const originalBase = process.env.NEXT_PUBLIC_BASE_URL

  beforeEach(() => {
    jest.clearAllMocks()
    process.env.NEXT_PUBLIC_BASE_URL = "https://actorrating.com"
  })

  afterEach(() => {
    if (originalBase === undefined) delete process.env.NEXT_PUBLIC_BASE_URL
    else process.env.NEXT_PUBLIC_BASE_URL = originalBase
  })

  it("redirects to the public origin when req.url is the internal bind address", async () => {
    mockFindInviterIdByCode.mockResolvedValue("inviter-1")

    const req = new NextRequest("https://0.0.0.0:3000/i/abc12345")
    const response = await GET(req, {
      params: Promise.resolve({ code: "abc12345" }),
    })

    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("https://actorrating.com/")
    expect(response.cookies.get(REF_COOKIE)?.value).toBe("abc12345")
    expect(mockFindInviterIdByCode).toHaveBeenCalledWith("abc12345")
  })

  it("still redirects to the public origin without setting the cookie for unknown codes", async () => {
    mockFindInviterIdByCode.mockResolvedValue(null)

    const req = new NextRequest("https://0.0.0.0:3000/i/unknown1")
    const response = await GET(req, {
      params: Promise.resolve({ code: "unknown1" }),
    })

    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("https://actorrating.com/")
    expect(response.cookies.get(REF_COOKIE)).toBeUndefined()
  })
})
