export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import {
  buildFeedbackCheckoutRedirectUrl,
  isFeedbackCheckoutConfigured,
} from "@/lib/feedback/checkout"
import { prisma } from "@/lib/prisma"
import { checkRateLimit } from "@/lib/rateLimit"
import { getClientIp } from "@/lib/requestProtection"
import { validateEmail } from "@/lib/validation"

const MAX_EMAIL_LENGTH = 254
const MAX_NAME_LENGTH = 200
const MAX_CLIP_URL_LENGTH = 2000
const MAX_ROLE_NOTES_LENGTH = 4000

type Body = {
  email?: unknown
  name?: unknown
  clipUrl?: unknown
  roleNotes?: unknown
  consent?: unknown
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return u.protocol === "http:" || u.protocol === "https:"
  } catch {
    return false
  }
}

/**
 * Create a pending FeedbackOrder, then return a checkout redirect URL when configured.
 * If FEEDBACK_CHECKOUT_URL is missing, still saves the request and returns checkoutAvailable: false.
 * No emails are sent from this route.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request)
    const limit = await checkRateLimit(clientIp, "feedbackOrder")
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

    const name =
      typeof body.name === "string" ? body.name.trim().slice(0, MAX_NAME_LENGTH) || null : null

    const clipUrl = typeof body.clipUrl === "string" ? body.clipUrl.trim() : ""
    if (!clipUrl || clipUrl.length > MAX_CLIP_URL_LENGTH || !isHttpUrl(clipUrl)) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid clip URL (unlisted YouTube, Vimeo, or Google Drive link)",
        },
        { status: 400 },
      )
    }

    const roleNotes =
      typeof body.roleNotes === "string"
        ? body.roleNotes.trim().slice(0, MAX_ROLE_NOTES_LENGTH) || null
        : null

    if (body.consent !== true) {
      return NextResponse.json(
        { error: "Please confirm you agree to share your clip for feedback" },
        { status: 400 },
      )
    }

    const session = await auth()
    const sessionUserId =
      typeof session?.user?.id === "string" && session.user.id.trim()
        ? session.user.id.trim()
        : null

    const order = await prisma.feedbackOrder.create({
      data: {
        email: rawEmail,
        name,
        clipUrl,
        roleNotes,
        consentAt: new Date(),
        userId: sessionUserId,
        status: "PENDING",
      },
      select: { id: true },
    })

    const checkoutConfigured = isFeedbackCheckoutConfigured()
    if (!checkoutConfigured) {
      return NextResponse.json({
        success: true,
        orderId: order.id,
        checkoutAvailable: false,
        message: "Checkout opening soon",
      })
    }

    const checkoutUrl = buildFeedbackCheckoutRedirectUrl({
      orderId: order.id,
      email: rawEmail,
    })

    if (!checkoutUrl) {
      return NextResponse.json({
        success: true,
        orderId: order.id,
        checkoutAvailable: false,
        message: "Checkout opening soon",
      })
    }

    return NextResponse.json({
      success: true,
      orderId: order.id,
      checkoutAvailable: true,
      checkoutUrl,
    })
  } catch (error) {
    console.error("Feedback order API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
