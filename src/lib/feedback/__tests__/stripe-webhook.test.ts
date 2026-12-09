/**
 * @jest-environment node
 */

import crypto from "node:crypto"
import {
  parseCheckoutSessionCompleted,
  verifyStripeWebhookSignature,
} from "@/lib/feedback/stripe-webhook"

function sign(rawBody: string, secret: string, t = 1_700_000_000) {
  const v1 = crypto
    .createHmac("sha256", secret)
    .update(`${t}.${rawBody}`, "utf8")
    .digest("hex")
  return { header: `t=${t},v1=${v1}`, t }
}

describe("verifyStripeWebhookSignature", () => {
  const secret = "whsec_abc"
  const body = '{"id":"evt_1"}'

  it("accepts a valid signature within tolerance", () => {
    const { header, t } = sign(body, secret)
    const result = verifyStripeWebhookSignature({
      rawBody: body,
      signatureHeader: header,
      secret,
      nowSec: t,
    })
    expect(result).toEqual({ ok: true, timestamp: t })
  })

  it("rejects a bad signature", () => {
    const result = verifyStripeWebhookSignature({
      rawBody: body,
      signatureHeader: "t=1700000000,v1=00",
      secret,
      nowSec: 1_700_000_000,
    })
    expect(result.ok).toBe(false)
  })

  it("rejects stale timestamps", () => {
    const { header, t } = sign(body, secret)
    const result = verifyStripeWebhookSignature({
      rawBody: body,
      signatureHeader: header,
      secret,
      nowSec: t + 10_000,
      toleranceSec: 300,
    })
    expect(result).toEqual({ ok: false, reason: "timestamp_out_of_tolerance" })
  })
})

describe("parseCheckoutSessionCompleted", () => {
  it("extracts client_reference_id and session id", () => {
    const parsed = parseCheckoutSessionCompleted({
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_123",
          client_reference_id: "ord_1",
          payment_status: "paid",
          customer_details: { email: "a@b.com" },
        },
      },
    })
    expect(parsed).toEqual({
      eventType: "checkout.session.completed",
      clientReferenceId: "ord_1",
      checkoutSessionId: "cs_123",
      customerEmail: "a@b.com",
      paymentStatus: "paid",
    })
  })
})
