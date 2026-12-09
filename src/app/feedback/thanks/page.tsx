import type { Metadata } from "next"
import Link from "next/link"
import { HomeLayout } from "@/components/layout"
import { prisma } from "@/lib/prisma"
import { pageSocial, SITE_URL } from "@/lib/seo/social"

export const dynamic = "force-dynamic"

const BASE = (process.env.NEXT_PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, "")
const TITLE = "Thank you — ActorRating Feedback"
const DESCRIPTION = "Your self-tape feedback request was received. We’ll send your breakdown within 48 hours."
const URL = `${BASE}/feedback/thanks`

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: false, follow: false },
  alternates: { canonical: URL },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
}

type SearchParams = Record<string, string | string[] | undefined>

function firstParam(value: string | string[] | undefined): string | null {
  if (typeof value === "string" && value.trim()) return value.trim()
  if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) {
    return value[0].trim()
  }
  return null
}

async function resolveOrderHint(params: {
  sessionId: string | null
  orderId: string | null
}): Promise<{ paid: boolean; found: boolean }> {
  try {
    if (params.orderId) {
      const byId = await prisma.feedbackOrder.findUnique({
        where: { id: params.orderId },
        select: { status: true },
      })
      if (byId) return { found: true, paid: byId.status === "PAID" }
    }
    if (params.sessionId) {
      const bySession = await prisma.feedbackOrder.findUnique({
        where: { checkoutSessionId: params.sessionId },
        select: { status: true },
      })
      if (bySession) return { found: true, paid: bySession.status === "PAID" }
    }
  } catch (error) {
    console.error("Feedback thanks lookup failed", error)
  }
  return { found: false, paid: false }
}

export default async function FeedbackThanksPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const resolved = await searchParams
  const sessionId =
    firstParam(resolved.session_id) ||
    firstParam(resolved.order) ||
    firstParam(resolved.sessionId)
  const orderId = firstParam(resolved.order_id) || firstParam(resolved.ref)
  const hint = await resolveOrderHint({ sessionId, orderId })

  return (
    <HomeLayout>
      <main className="mx-auto max-w-xl px-5 py-16 sm:px-8 sm:py-24">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FFD700]/80">
          ActorRating Feedback
        </p>
        <h1 className="[font-family:var(--font-cinzel),serif] text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Thank you
        </h1>
        <p className="mt-4 text-base leading-relaxed text-white/70">
          {hint.paid
            ? "Payment received. We’ll send your scored breakdown and written notes within 48 hours."
            : "Your request is in. If you just paid, confirmation can take a moment — we’ll deliver your scored breakdown and written notes within 48 hours of payment."}
        </p>
        <p className="mt-4 text-sm text-white/45">
          Questions? Email{" "}
          <a
            href="mailto:contact@actorrating.com"
            className="text-[#FFD700]/80 underline-offset-2 hover:underline"
          >
            contact@actorrating.com
          </a>
          .
        </p>
        <Link
          href="/feedback"
          className="mt-10 inline-flex min-h-[44px] items-center text-sm text-white/60 transition-colors hover:text-white"
        >
          ← Back to feedback
        </Link>
      </main>
    </HomeLayout>
  )
}
