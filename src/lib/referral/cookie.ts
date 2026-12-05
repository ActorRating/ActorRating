import type { NextResponse } from "next/server"
import {
  REF_COOKIE,
  REF_COOKIE_OPTIONS,
} from "@/lib/referral/constants"
import {
  isValidPersonalInviteCode,
  normalizePersonalInviteCode,
} from "@/lib/referral/code"

/** Value to store in the `ref` cookie, or null if the code is invalid. */
export function referralCookieValue(rawCode: string | null | undefined): string | null {
  const code = normalizePersonalInviteCode(rawCode)
  if (!isValidPersonalInviteCode(code)) return null
  return code
}

export function setReferralCookie(response: NextResponse, rawCode: string): boolean {
  const value = referralCookieValue(rawCode)
  if (!value) return false
  response.cookies.set(REF_COOKIE, value, REF_COOKIE_OPTIONS)
  return true
}

export function clearReferralCookie(response: NextResponse): void {
  response.cookies.set(REF_COOKIE, "", { ...REF_COOKIE_OPTIONS, maxAge: 0 })
}

export function readReferralCookie(store: {
  get(name: string): { value: string } | undefined
}): string | null {
  return referralCookieValue(store.get(REF_COOKIE)?.value)
}
