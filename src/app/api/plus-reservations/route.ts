export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { checkRateLimit } from "@/lib/rateLimit"
import { getClientIp } from "@/lib/requestProtection"
import { validateEmail } from "@/lib/validation"

const MAX_EMAIL_LENGTH = 254
const MAX_SOURCE_PATH_LENGTH = 500

type Body = {
  email?: unknown
  sourcePath?: unknown
}

/**
 * Public waitlist for ActorRating Plus (€19/yr demand test).
 * No payment, no billing providers. Dedupes by lowercased email.
 * Response never returns other users' data.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request)
    const limit = await checkRateLimit(clientIp, "plusReservation")
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 })
    }

    let body: Body
    try {
      body = (await request.json()) as Body
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
    }

    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    if (!rawEmail || rawEmail.length > MAX_EMAIL_LENGTH) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 })
    }

    const emailValidation = validateEmail(rawEmail)
    if (!emailValidation.isValid) {
      return NextResponse.json(
        { error: emailValidation.error || "Please enter a valid email address" },
        { status: 400 },
      )
    }

    const sourcePath =
      typeof body.sourcePath === "string"
        ? body.sourcePath.trim().slice(0, MAX_SOURCE_PATH_LENGTH) || null
        : null

    const session = await auth()
    const sessionUserId =
      typeof session?.user?.id === "string" && session.user.id.trim()
        ? session.user.id.trim()
        : null

    await prisma.plusReservation.upsert({
      where: { email: rawEmail },
      create: {
        email: rawEmail,
        userId: sessionUserId,
        sourcePath,
      },
      // Duplicate email → success without creating another row.
      update: {},
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Plus reservation API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
