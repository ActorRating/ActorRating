import { NextResponse } from "next/server"
import {
  countCountedInvites,
  decideInviteAttribution,
  inviteCountsTowardTotal,
} from "@/lib/referral/attribution"
import {
  generatePersonalInviteCode,
  isValidPersonalInviteCode,
  normalizePersonalInviteCode,
} from "@/lib/referral/code"
import {
  clearReferralCookie,
  readReferralCookie,
  referralCookieValue,
  setReferralCookie,
} from "@/lib/referral/cookie"
import { REF_COOKIE } from "@/lib/referral/constants"

describe("personal invite cookie", () => {
  it("normalizes and validates codes", () => {
    expect(normalizePersonalInviteCode(" AbC123xy ")).toBe("abc123xy")
    expect(isValidPersonalInviteCode("abc123xy")).toBe(true)
    expect(isValidPersonalInviteCode("ab")).toBe(false)
    expect(referralCookieValue("!!bad!!")).toBeNull()
    expect(referralCookieValue("goodcode")).toBe("goodcode")
  })

  it("sets a first-party ref cookie and can clear it", () => {
    const response = new NextResponse(null, { status: 302 })
    expect(setReferralCookie(response, "Invite01")).toBe(true)
    expect(response.cookies.get(REF_COOKIE)?.value).toBe("invite01")

    clearReferralCookie(response)
    expect(response.cookies.get(REF_COOKIE)?.value).toBe("")
  })

  it("reads the ref cookie from a cookie store", () => {
    const store = {
      get(name: string) {
        if (name === REF_COOKIE) return { value: "abc12345" }
        return undefined
      },
    }
    expect(readReferralCookie(store)).toBe("abc12345")
    expect(readReferralCookie({ get: () => undefined })).toBeNull()
  })

  it("generates codes of the expected shape", () => {
    const code = generatePersonalInviteCode()
    expect(isValidPersonalInviteCode(code)).toBe(true)
    expect(code).toHaveLength(8)
  })
})

describe("invite attribution rules", () => {
  it("skips missing inviter, self-invite, and already-attributed", () => {
    expect(
      decideInviteAttribution({
        inviteeId: "b",
        inviterId: null,
        alreadyAttributed: false,
      }),
    ).toEqual({ action: "skip", reason: "missing_inviter" })

    expect(
      decideInviteAttribution({
        inviteeId: "a",
        inviterId: "a",
        alreadyAttributed: false,
      }),
    ).toEqual({ action: "skip", reason: "self_invite" })

    expect(
      decideInviteAttribution({
        inviteeId: "b",
        inviterId: "a",
        alreadyAttributed: true,
      }),
    ).toEqual({ action: "skip", reason: "already_attributed" })
  })

  it("inserts when valid and enforces one inviter per user", () => {
    expect(
      decideInviteAttribution({
        inviteeId: "invitee-1",
        inviterId: "inviter-1",
        alreadyAttributed: false,
      }),
    ).toEqual({
      action: "insert",
      inviterId: "inviter-1",
      inviteeId: "invitee-1",
    })
  })

  it("counts an invite only after the invitee's first signed-in rating", () => {
    expect(inviteCountsTowardTotal(0)).toBe(false)
    expect(inviteCountsTowardTotal(1)).toBe(true)
    expect(inviteCountsTowardTotal(3)).toBe(true)
    expect(countCountedInvites([0, 0, 1, 4, 0])).toBe(2)
  })
})
