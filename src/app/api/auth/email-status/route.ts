export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { checkRateLimit } from "@/lib/rateLimit"
import { getClientIp } from "@/lib/requestProtection"
import { validateEmail } from "@/lib/validation"

/**
 * Sign-in helper: does this email already have an account?
 * Returns only a boolean so the sign-in page can send new people to sign-up.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request)
    const limit = await checkRateLimit(clientIp, "emailLookup")
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 })
    }

    const body = (await request.json()) as { email?: string }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const emailValidation = validateEmail(email)
    if (!emailValidation.isValid) {
      return NextResponse.json(
        { error: emailValidation.error || "Invalid email" },
        { status: 400 },
      )
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    })

    return NextResponse.json({ exists: Boolean(user) })
  } catch (error) {
    console.error("Email status API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
