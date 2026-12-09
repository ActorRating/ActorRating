import type { Metadata } from "next"
import { HomeLayout } from "@/components/layout"
import FeedbackPageClient from "@/components/feedback/FeedbackPageClient"
import { isFeedbackCheckoutConfigured } from "@/lib/feedback/checkout"
import { pageSocial, SITE_URL } from "@/lib/seo/social"

const BASE = (process.env.NEXT_PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, "")
const TITLE = "ActorRating Feedback — scored notes on your self-tape"
const DESCRIPTION =
  "Submit a self-tape link. Within 48 hours get scores on ActorRating’s five craft criteria plus written notes. €12 — refunded if we can’t deliver."
const URL = `${BASE}/feedback`

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: false, follow: true },
  alternates: { canonical: URL },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
}

/**
 * Pre-sell test page — intentionally noindex and omitted from sitemap / llms.
 * Checkout feature-flagged by FEEDBACK_CHECKOUT_URL presence.
 */
export default function FeedbackPage() {
  const checkoutAvailable = isFeedbackCheckoutConfigured()

  return (
    <HomeLayout>
      <FeedbackPageClient checkoutAvailable={checkoutAvailable} />
    </HomeLayout>
  )
}
