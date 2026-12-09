export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { resolvePerformanceOfTheWeek } from "@/lib/performance-of-the-week/resolve"

export async function GET() {
  try {
    const payload = await resolvePerformanceOfTheWeek()
    const res = NextResponse.json(payload)
    // Short browser/CDN cache; resolver also caches per Istanbul week.
    res.headers.set(
      "Cache-Control",
      "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
    )
    return res
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
