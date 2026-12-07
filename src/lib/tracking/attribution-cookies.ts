import type { NextRequest, NextResponse } from "next/server"
import {
  AR_SRC_COOKIE,
  AR_SRC_MAX_AGE_SEC,
  arSrcCookieOptions,
  isValidSource,
  normalizeAcquisitionSource,
} from "@/lib/tracking/source"

export const AR_UTM_SOURCE_COOKIE = "ar_utm_source"
export const AR_UTM_MEDIUM_COOKIE = "ar_utm_medium"
export const AR_UTM_CAMPAIGN_COOKIE = "ar_utm_campaign"
export const AR_UTM_TERM_COOKIE = "ar_utm_term"
export const AR_UTM_CONTENT_COOKIE = "ar_utm_content"

const UTM_COOKIE_OPTIONS = {
  path: "/",
  httpOnly: false,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: AR_SRC_MAX_AGE_SEC,
}

function clip(value: string | null | undefined, max: number): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  return trimmed.slice(0, max)
}

export type StoredAttribution = {
  source: string | null
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_term: string | null
  utm_content: string | null
}

export type SignupUtmFields = {
  signupUtmSource: string | null
  signupUtmMedium: string | null
  signupUtmCampaign: string | null
  signupUtmTerm: string | null
  signupUtmContent: string | null
}

export type RatingUtmFields = {
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  utmTerm: string | null
  utmContent: string | null
}

export function readAttributionFromRequest(
  request: NextRequest,
): StoredAttribution {
  const source = normalizeAcquisitionSource(
    request.cookies.get(AR_SRC_COOKIE)?.value,
  )
  const rawSource = clip(request.cookies.get(AR_UTM_SOURCE_COOKIE)?.value, 100)
  return {
    source,
    utm_source: rawSource ?? source,
    utm_medium: clip(request.cookies.get(AR_UTM_MEDIUM_COOKIE)?.value, 100),
    utm_campaign: clip(request.cookies.get(AR_UTM_CAMPAIGN_COOKIE)?.value, 200),
    utm_term: clip(request.cookies.get(AR_UTM_TERM_COOKIE)?.value, 200),
    utm_content: clip(request.cookies.get(AR_UTM_CONTENT_COOKIE)?.value, 200),
  }
}

/** Cookie jar shape shared by NextRequest cookies and `cookies()` from next/headers. */
export function readSignupUtmFromCookieStore(store: {
  get(name: string): { value: string } | undefined
}): SignupUtmFields {
  return {
    signupUtmSource: clip(store.get(AR_UTM_SOURCE_COOKIE)?.value, 100),
    signupUtmMedium: clip(store.get(AR_UTM_MEDIUM_COOKIE)?.value, 100),
    signupUtmCampaign: clip(store.get(AR_UTM_CAMPAIGN_COOKIE)?.value, 200),
    signupUtmTerm: clip(store.get(AR_UTM_TERM_COOKIE)?.value, 200),
    signupUtmContent: clip(store.get(AR_UTM_CONTENT_COOKIE)?.value, 200),
  }
}

export function ratingUtmFromSignup(fields: SignupUtmFields): RatingUtmFields {
  return {
    utmSource: fields.signupUtmSource,
    utmMedium: fields.signupUtmMedium,
    utmCampaign: fields.signupUtmCampaign,
    utmTerm: fields.signupUtmTerm,
    utmContent: fields.signupUtmContent,
  }
}

/**
 * Campaign value to store, or null when there is nothing new to write.
 * An existing non-empty campaign cookie always wins.
 */
export function campaignCookieToSet(
  utmCampaign: string | null | undefined,
  existingCampaign: string | null | undefined,
): string | null {
  const next = clip(utmCampaign, 200)
  if (!next) return null
  if (clip(existingCampaign, 200)) return null
  return next
}

/** Persist first-touch UTM detail cookies alongside ar_src. Does not replace ar_src once set. */
export function applyFirstTouchAttributionCookies(
  response: NextResponse,
  input: {
    source: string
    utmSource?: string | null
    utmMedium: string | null
    utmCampaign: string | null
    utmTerm?: string | null
    utmContent: string | null
    existingSource?: string | null
    existingCampaign?: string | null
  },
) {
  if (input.existingSource) return

  response.cookies.set(AR_SRC_COOKIE, input.source, arSrcCookieOptions())

  const rawSource = input.utmSource?.trim() || input.source
  response.cookies.set(AR_UTM_SOURCE_COOKIE, rawSource.slice(0, 100), UTM_COOKIE_OPTIONS)

  if (input.utmMedium) {
    response.cookies.set(AR_UTM_MEDIUM_COOKIE, input.utmMedium, UTM_COOKIE_OPTIONS)
  }
  const campaign = campaignCookieToSet(input.utmCampaign, input.existingCampaign)
  if (campaign) {
    response.cookies.set(AR_UTM_CAMPAIGN_COOKIE, campaign, UTM_COOKIE_OPTIONS)
  }
  if (input.utmTerm) {
    response.cookies.set(AR_UTM_TERM_COOKIE, input.utmTerm, UTM_COOKIE_OPTIONS)
  }
  if (input.utmContent) {
    response.cookies.set(
      AR_UTM_CONTENT_COOKIE,
      input.utmContent,
      UTM_COOKIE_OPTIONS,
    )
  }
}

/**
 * Store utm_campaign when the landing URL has one and the cookie is empty.
 * Independent of ar_src: a recognized source is not required, and an existing
 * ar_src does not block the write. Never replaces a campaign cookie already set.
 */
export function fillEmptyCampaignCookie(
  response: NextResponse,
  input: {
    utmCampaign: string | null | undefined
    existingCampaign: string | null | undefined
  },
) {
  if (response.cookies.get(AR_UTM_CAMPAIGN_COOKIE)?.value) return
  const campaign = campaignCookieToSet(input.utmCampaign, input.existingCampaign)
  if (!campaign) return
  response.cookies.set(AR_UTM_CAMPAIGN_COOKIE, campaign, UTM_COOKIE_OPTIONS)
}

function fillEmptyUtmCookie(
  response: NextResponse,
  name: string,
  nextValue: string | null | undefined,
  existingValue: string | null | undefined,
  max: number,
) {
  if (response.cookies.get(name)?.value) return
  if (clip(existingValue, max)) return
  const next = clip(nextValue, max)
  if (!next) return
  response.cookies.set(name, next, UTM_COOKIE_OPTIONS)
}

/**
 * Fill empty first-touch UTM detail cookies from the landing URL.
 * Independent of recognized ar_src channels; never overwrites an existing cookie.
 */
export function fillEmptyUtmDetailCookies(
  response: NextResponse,
  input: {
    utmSource?: string | null
    utmMedium?: string | null
    utmCampaign?: string | null
    utmTerm?: string | null
    utmContent?: string | null
    existing?: {
      utmSource?: string | null
      utmMedium?: string | null
      utmCampaign?: string | null
      utmTerm?: string | null
      utmContent?: string | null
    }
  },
) {
  const existing = input.existing ?? {}
  fillEmptyUtmCookie(
    response,
    AR_UTM_SOURCE_COOKIE,
    input.utmSource,
    existing.utmSource,
    100,
  )
  fillEmptyUtmCookie(
    response,
    AR_UTM_MEDIUM_COOKIE,
    input.utmMedium,
    existing.utmMedium,
    100,
  )
  fillEmptyCampaignCookie(response, {
    utmCampaign: input.utmCampaign,
    existingCampaign: existing.utmCampaign,
  })
  fillEmptyUtmCookie(
    response,
    AR_UTM_TERM_COOKIE,
    input.utmTerm,
    existing.utmTerm,
    200,
  )
  fillEmptyUtmCookie(
    response,
    AR_UTM_CONTENT_COOKIE,
    input.utmContent,
    existing.utmContent,
    200,
  )
}

/** ar_src first-touch, then UTM fills that do not depend on ar_src. */
export function applyPageviewAttributionCookies(
  response: NextResponse,
  input: {
    attribution?: {
      source: string
      utmSource?: string | null
      utmMedium: string | null
      utmCampaign: string | null
      utmTerm?: string | null
      utmContent: string | null
      existingSource?: string | null
    } | null
    utmSource?: string | null
    utmMedium?: string | null
    utmCampaign?: string | null
    utmTerm?: string | null
    utmContent?: string | null
    existingCampaign?: string | null
    existingUtm?: {
      utmSource?: string | null
      utmMedium?: string | null
      utmCampaign?: string | null
      utmTerm?: string | null
      utmContent?: string | null
    }
  },
) {
  const attribution = input.attribution
  if (attribution?.source && isValidSource(attribution.source)) {
    applyFirstTouchAttributionCookies(response, {
      ...attribution,
      existingCampaign: input.existingCampaign ?? input.existingUtm?.utmCampaign,
    })
  }
  fillEmptyUtmDetailCookies(response, {
    utmSource: input.utmSource ?? attribution?.utmSource,
    utmMedium: input.utmMedium ?? attribution?.utmMedium,
    utmCampaign: input.utmCampaign,
    utmTerm: input.utmTerm ?? attribution?.utmTerm,
    utmContent: input.utmContent ?? attribution?.utmContent,
    existing: {
      utmSource: input.existingUtm?.utmSource,
      utmMedium: input.existingUtm?.utmMedium,
      utmCampaign: input.existingCampaign ?? input.existingUtm?.utmCampaign,
      utmTerm: input.existingUtm?.utmTerm,
      utmContent: input.existingUtm?.utmContent,
    },
  })
}
