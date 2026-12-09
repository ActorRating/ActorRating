export const dynamic = "force-dynamic"
export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isStripeWebhookConfigured } from "@/lib/feedback/checkout"
import {
  parseCheckoutSessionCompleted,
  verifyStripeWebhookSignature,
} from "@/lib/feedback/stripe-webhook"
import { prisma } from "@/lib/prisma"

/**
 * Optional Stripe webhook for FeedbackOrder payment confirmation.
 * Enabled only when STRIPE_WEBHOOK_SECRET is set. No Stripe secret API key required.
 * Handles checkout.session.completed — matches client_reference_id to FeedbackOrder.id.
 */
export async function POST(request: NextRequest) {
  if (!isStripeWebhookConfigured()) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 })
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET!.trim()
  const rawBody = await request.text()
  const signatureHeader = request.headers.get("stripe-signature")

  const verified = verifyStripeWebhookSignature({
    rawBody,
    signatureHeader,
    secret,
  })

  if (!verified.ok) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody) as unknown
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const payload = parseCheckoutSessionCompleted(parsed)
  if (!payload) {
    return NextResponse.json({ received: true })
  }

  // Acknowledge other event types without error (Stripe may send extras).
  if (payload.eventType !== "checkout.session.completed") {
    return NextResponse.json({ received: true })
  }

  const orderId = payload.clientReferenceId
  if (!orderId) {
    console.warn("Stripe feedback webhook: missing client_reference_id")
    return NextResponse.json({ received: true })
  }

  try {
    const existing = await prisma.feedbackOrder.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, checkoutSessionId: true },
    })

    if (!existing) {
      console.warn("Stripe feedback webhook: unknown order", orderId)
      return NextResponse.json({ received: true })
    }

    if (existing.status === "PAID") {
      // Idempotent — optionally backfill session id.
      if (!existing.checkoutSessionId && payload.checkoutSessionId) {
        await prisma.feedbackOrder.update({
          where: { id: orderId },
          data: { checkoutSessionId: payload.checkoutSessionId },
        })
      }
      return NextResponse.json({ received: true })
    }

    await prisma.feedbackOrder.update({
      where: { id: orderId },
      data: {
        status: "PAID",
        paidAt: new Date(),
        checkoutSessionId: payload.checkoutSessionId,
      },
    })

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error("Stripe feedback webhook error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
