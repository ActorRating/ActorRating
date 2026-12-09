/**
 * @jest-environment node
 */

import {
  buildFeedbackCheckoutRedirectUrl,
  isFeedbackCheckoutConfigured,
} from "@/lib/feedback/checkout"

describe("feedback checkout helpers", () => {
  const prev = process.env.FEEDBACK_CHECKOUT_URL

  afterEach(() => {
    if (prev === undefined) delete process.env.FEEDBACK_CHECKOUT_URL
    else process.env.FEEDBACK_CHECKOUT_URL = prev
  })

  it("treats missing URL as not configured", () => {
    delete process.env.FEEDBACK_CHECKOUT_URL
    expect(isFeedbackCheckoutConfigured()).toBe(false)
    expect(
      buildFeedbackCheckoutRedirectUrl({ orderId: "o1", email: "a@b.com" }),
    ).toBeNull()
  })

  it("builds Stripe Payment Link params", () => {
    process.env.FEEDBACK_CHECKOUT_URL = "https://buy.stripe.com/test_link/"
    expect(isFeedbackCheckoutConfigured()).toBe(true)
    const url = buildFeedbackCheckoutRedirectUrl({
      orderId: "ord_99",
      email: "actor@example.com",
    })
    expect(url).toContain("https://buy.stripe.com/test_link")
    expect(url).toContain("client_reference_id=ord_99")
    expect(url).toContain("prefilled_email=actor%40example.com")
  })

  it("appends ref for other hosts", () => {
    process.env.FEEDBACK_CHECKOUT_URL = "https://pay.example.org/x?utm=1"
    const url = buildFeedbackCheckoutRedirectUrl({
      orderId: "ord_99",
      email: "actor@example.com",
    })
    expect(url).toBe("https://pay.example.org/x?utm=1&ref=ord_99")
  })
})
