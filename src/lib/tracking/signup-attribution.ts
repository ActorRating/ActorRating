import type { NextResponse } from "next/server"
import { AR_SRC_MAX_AGE_SEC } from "@/lib/tracking/source"
import { REF_COOKIE } from "@/lib/referral/constants"

/** First-touch referral/invite code cookie (query or personal ref). */
export const AR_REFERRAL_COOKIE = "ar_referral_code"
/** First-touch referrer hostname only. */
export const AR_REFERRER_DOMAIN_COOKIE = "ar_referrer_domain"

const ATTR_COOKIE_OPTIONS = {
  path: "/",
  httpOnly: false,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: AR_SRC_MAX_AGE_SEC,
}

const OWN_HOST_SUFFIXES = ["actorrating.com", "localhost", "127.0.0.1"]

function clip(value: string | null | undefined, max: number): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  return trimmed.slice(0, max)
}

/** Normalize invite/referral codes for first-touch storage (no PII). */
export function normalizeReferralCode(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 64)
  return cleaned || null
}

/**
 * Prefer ?ref=, then ?invite=, then legacy ?code= on register landings.
 * Values are clipped codes only — never full URLs or emails.
 */
export function referralCodeFromSearchParams(
  params: URLSearchParams,
): string | null {
  return (
    normalizeReferralCode(params.get("ref")) ??
    normalizeReferralCode(params.get("invite")) ??
    normalizeReferralCode(params.get("code"))
  )
}

/** Hostname only from a full referrer URL; null for empty / unparsable / own site. */
export function extractReferrerDomain(
  referrer: string | null | undefined,
): string | null {
  const raw = referrer?.trim()
  if (!raw) return null
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, "")
    if (!host) return null
    if (
      OWN_HOST_SUFFIXES.some(
        (suffix) => host === suffix || host.endsWith(`.${suffix}`),
      )
    ) {
      return null
    }
    return host.slice(0, 253)
  } catch {
    return null
  }
}

export type SignupAttributionExtras = {
  signupReferralCode: string | null
  signupReferrerDomain: string | null
}

export function readSignupAttributionExtrasFromCookieStore(store: {
  get(name: string): { value: string } | undefined
}): SignupAttributionExtras {
  const fromAttr = normalizeReferralCode(store.get(AR_REFERRAL_COOKIE)?.value)
  const fromRef = normalizeReferralCode(store.get(REF_COOKIE)?.value)
  return {
    signupReferralCode: fromAttr ?? fromRef,
    signupReferrerDomain: clip(store.get(AR_REFERRER_DOMAIN_COOKIE)?.value, 253),
  }
}

/**
 * First-touch only: set referral + referrer-domain cookies when empty.
 * Does not overwrite once set.
 */
export function applySignupAttributionExtraCookies(
  response: NextResponse,
  input: {
    referralCode?: string | null
    referrerDomain?: string | null
    existingReferralCode?: string | null
    existingReferrerDomain?: string | null
  },
) {
  if (
    !input.existingReferralCode &&
    !response.cookies.get(AR_REFERRAL_COOKIE)?.value
  ) {
    const code = normalizeReferralCode(input.referralCode)
    if (code) {
      response.cookies.set(AR_REFERRAL_COOKIE, code, ATTR_COOKIE_OPTIONS)
    }
  }

  if (
    !input.existingReferrerDomain &&
    !response.cookies.get(AR_REFERRER_DOMAIN_COOKIE)?.value
  ) {
    const domain = clip(input.referrerDomain, 253)
    if (domain) {
      response.cookies.set(AR_REFERRER_DOMAIN_COOKIE, domain, ATTR_COOKIE_OPTIONS)
    }
  }
}

export const PRE_TRACKING_SOURCE = "unknown/pre-tracking"
export const DIRECT_UNKNOWN_SOURCE = "direct/unknown"

/**
 * Group key for activation stats:
 * utm_source → referral code → referrer domain → direct/unknown.
 * Pre-tracking users (no capture timestamp) → unknown/pre-tracking.
 */
export function resolveActivationSource(input: {
  signupAttributionCapturedAt: Date | string | null | undefined
  signupUtmSource?: string | null
  signupReferralCode?: string | null
  signupReferrerDomain?: string | null
}): string {
  if (!input.signupAttributionCapturedAt) {
    return PRE_TRACKING_SOURCE
  }
  const utm = clip(input.signupUtmSource, 100)
  if (utm) return utm
  const referral = normalizeReferralCode(input.signupReferralCode)
  if (referral) return `ref:${referral}`
  const domain = clip(input.signupReferrerDomain, 253)
  if (domain) return domain
  return DIRECT_UNKNOWN_SOURCE
}
