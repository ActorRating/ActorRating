export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { findInviterIdByCode } from "@/lib/referral/service"
import { setReferralCookie } from "@/lib/referral/cookie"
import { normalizePersonalInviteCode } from "@/lib/referral/code"
import { publicSiteUrl } from "@/lib/site-url"

/**
 * Personal invite link: /i/<code>
 * Sets first-party `ref` cookie (7 days) and redirects home.
 * Invalid / unknown codes still redirect home without setting the cookie.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: raw } = await params
  const code = normalizePersonalInviteCode(raw)
  // Use the public origin — req.url is the internal bind address behind Traefik.
  const home = publicSiteUrl("/")

  const response = NextResponse.redirect(home, 302)

  if (!code) return response

  const inviterId = await findInviterIdByCode(code)
  if (!inviterId) return response

  setReferralCookie(response, code)
  return response
}
