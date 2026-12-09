/**
 * Manual Stripe webhook signature verification (no `stripe` npm dependency).
 * Spec: https://stripe.com/docs/webhooks/signatures
 */

import crypto from "node:crypto"

const DEFAULT_TOLERANCE_SEC = 300

export type StripeWebhookVerifyResult =
  | { ok: true; timestamp: number }
  | { ok: false; reason: string }

/**
 * Verify Stripe-Signature header against the raw request body and webhook secret.
 */
export function verifyStripeWebhookSignature(params: {
  rawBody: string
  signatureHeader: string | null
  secret: string
  toleranceSec?: number
  nowSec?: number
}): StripeWebhookVerifyResult {
  const secret = params.secret.trim()
  if (!secret) {
    return { ok: false, reason: "missing_secret" }
  }

  const header = params.signatureHeader?.trim()
  if (!header) {
    return { ok: false, reason: "missing_signature" }
  }

  const parts = header.split(",").map((p) => p.trim())
  let timestamp: number | null = null
  const v1Signatures: string[] = []

  for (const part of parts) {
    const eq = part.indexOf("=")
    if (eq === -1) continue
    const key = part.slice(0, eq)
    const value = part.slice(eq + 1)
    if (key === "t") {
      const n = Number(value)
      if (Number.isFinite(n)) timestamp = n
    } else if (key === "v1" && value) {
      v1Signatures.push(value)
    }
  }

  if (timestamp == null || v1Signatures.length === 0) {
    return { ok: false, reason: "malformed_signature" }
  }

  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000)
  const tolerance = params.toleranceSec ?? DEFAULT_TOLERANCE_SEC
  if (Math.abs(nowSec - timestamp) > tolerance) {
    return { ok: false, reason: "timestamp_out_of_tolerance" }
  }

  const signedPayload = `${timestamp}.${params.rawBody}`
  const expected = crypto.createHmac("sha256", secret).update(signedPayload, "utf8").digest("hex")

  const expectedBuf = Buffer.from(expected, "utf8")
  let matched = false
  for (const sig of v1Signatures) {
    const sigBuf = Buffer.from(sig, "utf8")
    if (sigBuf.length !== expectedBuf.length) continue
    if (crypto.timingSafeEqual(expectedBuf, sigBuf)) {
      matched = true
      break
    }
  }

  if (!matched) {
    return { ok: false, reason: "signature_mismatch" }
  }

  return { ok: true, timestamp }
}

export type CheckoutSessionCompletedPayload = {
  eventType: string
  clientReferenceId: string | null
  checkoutSessionId: string | null
  customerEmail: string | null
  paymentStatus: string | null
}

/**
 * Extract fields we need from a Stripe event JSON (checkout.session.completed).
 */
export function parseCheckoutSessionCompleted(
  body: unknown,
): CheckoutSessionCompletedPayload | null {
  if (!body || typeof body !== "object") return null
  const event = body as {
    type?: unknown
    data?: { object?: Record<string, unknown> }
  }
  const eventType = typeof event.type === "string" ? event.type : ""
  const obj = event.data?.object
  if (!obj || typeof obj !== "object") {
    return {
      eventType,
      clientReferenceId: null,
      checkoutSessionId: null,
      customerEmail: null,
      paymentStatus: null,
    }
  }

  const clientReferenceId =
    typeof obj.client_reference_id === "string" && obj.client_reference_id.trim()
      ? obj.client_reference_id.trim()
      : null
  const checkoutSessionId =
    typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : null
  const customerEmail =
    typeof obj.customer_details === "object" &&
    obj.customer_details &&
    typeof (obj.customer_details as { email?: unknown }).email === "string"
      ? ((obj.customer_details as { email: string }).email || "").trim() || null
      : typeof obj.customer_email === "string"
        ? obj.customer_email.trim() || null
        : null
  const paymentStatus =
    typeof obj.payment_status === "string" ? obj.payment_status : null

  return {
    eventType,
    clientReferenceId,
    checkoutSessionId,
    customerEmail,
    paymentStatus,
  }
}
