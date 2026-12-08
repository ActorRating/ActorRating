export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPublicStats } from "@/lib/stats/public-stats"

/** CDN / shared cache TTL for the public aggregates payload (seconds). */
export const PUBLIC_STATS_S_MAXAGE_SECONDS = 300

/**
 * GET /api/stats
 *
 * Public read-only site aggregates. Signed-in ratings only; no user identities
 * or emails. Cached for 5 minutes via s-maxage.
 */
export async function GET() {
  try {
    const payload = await getPublicStats(prisma)
    const res = NextResponse.json(payload)
    res.headers.set(
      "Cache-Control",
      `public, s-maxage=${PUBLIC_STATS_S_MAXAGE_SECONDS}, stale-while-revalidate=600`,
    )
    return res
  } catch (err) {
    console.error("public stats error", err)
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 })
  }
}
