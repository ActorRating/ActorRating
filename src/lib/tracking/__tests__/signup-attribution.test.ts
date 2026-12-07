import { NextResponse } from "next/server"
import {
  applySignupAttributionExtraCookies,
  AR_REFERRAL_COOKIE,
  AR_REFERRER_DOMAIN_COOKIE,
  DIRECT_UNKNOWN_SOURCE,
  extractReferrerDomain,
  normalizeReferralCode,
  PRE_TRACKING_SOURCE,
  readSignupAttributionExtrasFromCookieStore,
  referralCodeFromSearchParams,
  resolveActivationSource,
} from "@/lib/tracking/signup-attribution"
import { fillEmptyUtmDetailCookies } from "@/lib/tracking/attribution-cookies"

describe("signup attribution helpers", () => {
  it("normalizes referral codes and prefers ref > invite > code", () => {
    expect(normalizeReferralCode(" AbC-12 ")).toBe("abc-12")
    expect(normalizeReferralCode("!!")).toBeNull()

    const params = new URLSearchParams(
      "invite=frominvite&code=fromcode&ref=FromRef",
    )
    expect(referralCodeFromSearchParams(params)).toBe("fromref")

    expect(
      referralCodeFromSearchParams(new URLSearchParams("invite=onlyInvite")),
    ).toBe("onlyinvite")
  })

  it("extracts referrer domain only and ignores own hosts", () => {
    expect(extractReferrerDomain("https://www.reddit.com/r/movies")).toBe(
      "reddit.com",
    )
    expect(extractReferrerDomain("https://actorrating.com/rate")).toBeNull()
    expect(extractReferrerDomain("https://www.actorrating.com/")).toBeNull()
    expect(extractReferrerDomain("")).toBeNull()
    expect(extractReferrerDomain("not-a-url")).toBeNull()
  })

  it("sets first-touch referral and referrer cookies without overwrite", () => {
    const response = new NextResponse(null, { status: 204 })
    applySignupAttributionExtraCookies(response, {
      referralCode: "friend01",
      referrerDomain: "t.co",
    })
    expect(response.cookies.get(AR_REFERRAL_COOKIE)?.value).toBe("friend01")
    expect(response.cookies.get(AR_REFERRER_DOMAIN_COOKIE)?.value).toBe("t.co")

    applySignupAttributionExtraCookies(response, {
      referralCode: "other",
      referrerDomain: "google.com",
      existingReferralCode: "friend01",
      existingReferrerDomain: "t.co",
    })
    expect(response.cookies.get(AR_REFERRAL_COOKIE)?.value).toBe("friend01")
    expect(response.cookies.get(AR_REFERRER_DOMAIN_COOKIE)?.value).toBe("t.co")
  })

  it("reads referral from ar_referral_code or legacy ref cookie", () => {
    expect(
      readSignupAttributionExtrasFromCookieStore({
        get(name) {
          if (name === AR_REFERRAL_COOKIE) return { value: "abc12345" }
          return undefined
        },
      }).signupReferralCode,
    ).toBe("abc12345")

    expect(
      readSignupAttributionExtrasFromCookieStore({
        get(name) {
          if (name === "ref") return { value: "legacy99" }
          return undefined
        },
      }).signupReferralCode,
    ).toBe("legacy99")
  })

  it("resolves activation source with the documented fallback order", () => {
    expect(
      resolveActivationSource({
        signupAttributionCapturedAt: null,
        signupUtmSource: "x",
      }),
    ).toBe(PRE_TRACKING_SOURCE)

    expect(
      resolveActivationSource({
        signupAttributionCapturedAt: new Date(),
        signupUtmSource: "newsletter",
        signupReferralCode: "abc",
        signupReferrerDomain: "reddit.com",
      }),
    ).toBe("newsletter")

    expect(
      resolveActivationSource({
        signupAttributionCapturedAt: new Date(),
        signupUtmSource: null,
        signupReferralCode: "abc123",
        signupReferrerDomain: "reddit.com",
      }),
    ).toBe("ref:abc123")

    expect(
      resolveActivationSource({
        signupAttributionCapturedAt: new Date(),
        signupUtmSource: null,
        signupReferralCode: null,
        signupReferrerDomain: "reddit.com",
      }),
    ).toBe("reddit.com")

    expect(
      resolveActivationSource({
        signupAttributionCapturedAt: new Date(),
        signupUtmSource: null,
        signupReferralCode: null,
        signupReferrerDomain: null,
      }),
    ).toBe(DIRECT_UNKNOWN_SOURCE)
  })

  it("fills empty freeform UTM cookies without a recognized ar_src", () => {
    const response = new NextResponse(null, { status: 204 })
    fillEmptyUtmDetailCookies(response, {
      utmSource: "newsletter",
      utmMedium: "email",
      utmCampaign: "launch",
    })
    expect(response.cookies.get("ar_utm_source")?.value).toBe("newsletter")
    expect(response.cookies.get("ar_utm_medium")?.value).toBe("email")
    expect(response.cookies.get("ar_utm_campaign")?.value).toBe("launch")
    expect(response.cookies.get("ar_src")).toBeUndefined()
  })
})
