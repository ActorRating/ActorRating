import { NextRequest, NextResponse } from "next/server"
import { requireAdminSession } from "@/lib/admin/requireAdmin"
import {
  getActivationStats,
  parseActivationLookbackDays,
} from "@/lib/admin/getActivationStats"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Admin activation stats: share of new signups who submit a first rating
 * within 48 hours, broken down by first-touch source.
 *
 * Auth (either):
 * - Signed-in admin session (ADMIN_EMAIL)
 * - Header `x-admin-stats-token: $ADMIN_STATS_TOKEN` (or Authorization: Bearer …)
 *
 * Query: `?days=30` (default 30; also accepts 7/14/60/90)
 */
function tokenAuthorized(request: NextRequest): boolean {
  const expected = process.env.ADMIN_STATS_TOKEN?.trim()
  if (!expected) return false

  const headerToken = request.headers.get("x-admin-stats-token")?.trim()
  if (headerToken && headerToken === expected) return true

  const auth = request.headers.get("authorization")?.trim() ?? ""
  if (auth.toLowerCase().startsWith("bearer ")) {
    const bearer = auth.slice(7).trim()
    if (bearer && bearer === expected) return true
  }
  return false
}

export async function GET(request: NextRequest) {
  const byToken = tokenAuthorized(request)
  if (!byToken) {
    const admin = await requireAdminSession()
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  const days = parseActivationLookbackDays(
    request.nextUrl.searchParams.get("days"),
  )

  try {
    const stats = await getActivationStats(days)
    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("[activation-stats]", error)
    return NextResponse.json(
      { error: "Failed to load activation stats" },
      { status: 500 },
    )
  }
}
