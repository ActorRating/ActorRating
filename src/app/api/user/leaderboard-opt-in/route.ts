export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/authUser"
import { prisma } from "@/lib/prisma"
import { setLeaderboardOptIn } from "@/lib/leaderboard/service"

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId()
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { leaderboardOptIn: true },
    })
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    return NextResponse.json({ leaderboardOptIn: user.leaderboardOptIn })
  } catch (error) {
    console.error("Leaderboard opt-in GET error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId()
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await request.json()) as { leaderboardOptIn?: unknown }
    if (typeof body.leaderboardOptIn !== "boolean") {
      return NextResponse.json(
        { error: "leaderboardOptIn boolean required" },
        { status: 400 },
      )
    }

    const updated = await setLeaderboardOptIn(userId, body.leaderboardOptIn)
    return NextResponse.json(updated)
  } catch (error) {
    console.error("Leaderboard opt-in PUT error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
