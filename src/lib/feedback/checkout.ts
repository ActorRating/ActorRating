/**
 * Processor-agnostic checkout URL builder for the /feedback pre-sell.
 * Feature flag: presence of FEEDBACK_CHECKOUT_URL.
 */

const STRIPE_PAYMENT_LINK_HOST = "buy.stripe.com"

export function isFeedbackCheckoutConfigured(): boolean {
  const url = process.env.FEEDBACK_CHECKOUT_URL?.trim()
  return Boolean(url && /^https?:\/\//i.test(url))
}

export function getFeedbackCheckoutBaseUrl(): string | null {
  if (!isFeedbackCheckoutConfigured()) return null
  return process.env.FEEDBACK_CHECKOUT_URL!.trim().replace(/\/$/, "")
}

function isStripePaymentLink(url: URL): boolean {
  return url.hostname.toLowerCase() === STRIPE_PAYMENT_LINK_HOST
}

/**
 * Build the redirect URL for a pending FeedbackOrder.
 * - Stripe Payment Links (buy.stripe.com): client_reference_id + prefilled_email
 * - Other hosts: append ref=<orderId> (preserves existing query)
 */
export function buildFeedbackCheckoutRedirectUrl(params: {
  orderId: string
  email: string
}): string | null {
  const base = getFeedbackCheckoutBaseUrl()
  if (!base) return null

  let url: URL
  try {
    url = new URL(base)
  } catch {
    return null
  }

  if (isStripePaymentLink(url)) {
    url.searchParams.set("client_reference_id", params.orderId)
    url.searchParams.set("prefilled_email", params.email)
    return url.toString()
  }

  if (!url.searchParams.has("ref")) {
    url.searchParams.set("ref", params.orderId)
  }
  return url.toString()
}

export function isStripeWebhookConfigured(): boolean {
  return Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim())
}
