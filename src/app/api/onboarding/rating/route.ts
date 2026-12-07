export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { resolveUser } from "@/lib/auth/resolveUser"
import { markRatingOnboardingDone } from "@/lib/rating-onboarding"

/**
 * POST /api/onboarding/rating
 * Marks the post-signup Rate-3 flow as finished (completed or skipped).
 * Body: { skipped?: boolean } — both paths set the same completion timestamp.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    const result = await resolveUser(session)
    if (result.status !== "authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Ignore body shape beyond optional skipped (reserved for analytics later).
    await req.json().catch(() => ({}))

    await markRatingOnboardingDone(result.user.id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Rating onboarding completion error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
