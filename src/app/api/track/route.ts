import { NextResponse } from "next/server"
import {
  AR_SRC_COOKIE,
  arSrcCookieOptions,
  normalizeAcquisitionSource,
} from "@/lib/tracking/source"
import { publicSiteUrl } from "@/lib/site-url"

/**
 * Acquisition short link: /api/track?src=tiktok|instagram|youtube|x
 * Sets ar_src cookie and redirects to /?src=… so the first pageview
 * beacon records utmSource for the admin dashboard.
 * Alias: ?src=twitter → x.
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const src = normalizeAcquisitionSource(url.searchParams.get("src"))

  // Public origin — req.url is the internal bind address behind Traefik.
  const dest = publicSiteUrl("/")
  if (src) {
    dest.searchParams.set("src", src)
  }

  const response = NextResponse.redirect(dest)

  if (src) {
    response.cookies.set(AR_SRC_COOKIE, src, arSrcCookieOptions())
  }

  return response
}
