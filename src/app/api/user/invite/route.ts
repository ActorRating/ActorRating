export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/authUser"
import {
  countQualifiedInvites,
  ensureUserInviteCode,
  personalInviteUrl,
} from "@/lib/referral/service"

/** GET personal invite link + qualified join count (never the invitee list). */
export async function GET() {
  try {
    const userId = await getAuthenticatedUserId()
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const code = await ensureUserInviteCode(userId)
    const joinedCount = await countQualifiedInvites(userId)

    return NextResponse.json({
      code,
      url: personalInviteUrl(code),
      joinedCount,
    })
  } catch (error) {
    console.error("Invite GET error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
