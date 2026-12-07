import type { Metadata } from "next"
import Link from "next/link"
import { HomeLayout } from "@/components/layout"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import {
  ORGANIZATION_CONTACT_EMAIL,
  buildOrganizationJsonLd,
} from "@/lib/seo/organization-jsonld"
import { pageSocial, SITE_URL } from "@/lib/seo/social"

export const revalidate = 86400

const BASE = (process.env.NEXT_PUBLIC_BASE_URL || SITE_URL).replace(/\/$/, "")
const TITLE = "Contact ActorRating"
const DESCRIPTION =
  "Email ActorRating at contact@actorrating.com for corrections, press, partnerships, and data questions. No invented phone or postal address."
const URL = `${BASE}/contact`

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: "index, follow",
  alternates: { canonical: URL },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
}

const TOPICS = [
  {
    title: "Corrections",
    body: "Tell us about wrong titles, role credits, cast links, broken pages, or other catalog mistakes you want reviewed. Include the page URL and what looks wrong so we can check against the live data.",
  },
  {
    title: "Press",
    body: "Journalists and editors can reach us for product context, methodology questions, or interview requests. Link any prior coverage or deadline when you write.",
  },
  {
    title: "Partnerships",
    body: "For collaboration ideas that fit ActorRating’s focus on acting performances — not film-quality scores — describe the proposal and who you represent.",
  },
  {
    title: "Data questions",
    body: "Questions about how community scores are computed, what signed-in ratings mean, or how public pages relate to our methodology belong here. Prefer citing a specific URL when asking about a score.",
  },
] as const

export default function ContactPage() {
  const crumbs = breadcrumbJsonLd(BASE, [
    { name: "Home", path: "/" },
    { name: "Contact", path: "/contact" },
  ])
  // Always emit production canonical org entity (same as homepage).
  const organization = buildOrganizationJsonLd(SITE_URL)

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }}
      />
      <HomeLayout>
        <main className="min-h-screen bg-black text-white">
          <article className="mx-auto max-w-3xl px-5 sm:px-8 py-16 sm:py-24">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-3">
              Contact
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              Contact ActorRating
            </h1>
            <p className="text-white/80 leading-relaxed mb-6">
              ActorRating rates acting performances — an actor in a specific film —
              with craft criteria chosen by signed-in community members. Use this page
              when you need to reach the team about the catalog, scores, or the product.
              We publish a monitored email address only; we do not list a phone number or
              postal mailing address on this site.
            </p>
            <p className="text-white/80 leading-relaxed mb-10">
              Email{" "}
              <a
                href={`mailto:${ORGANIZATION_CONTACT_EMAIL}`}
                className="text-[#FFD700] hover:underline"
              >
                {ORGANIZATION_CONTACT_EMAIL}
              </a>
              . That is the same address listed in{" "}
              <Link href="/llms.txt" className="text-[#FFD700] hover:underline">
                llms.txt
              </Link>
              , privacy, and terms. Please use a clear subject line and include relevant
              page links so we can respond with accurate context.
            </p>

            <section className="space-y-8 mb-12">
              <h2 className="text-xl font-semibold text-[#FFD700]">What to send</h2>
              {TOPICS.map((topic) => (
                <div key={topic.title} className="space-y-2">
                  <h3 className="text-lg font-semibold text-white">{topic.title}</h3>
                  <p className="text-white/80 leading-relaxed">{topic.body}</p>
                </div>
              ))}
            </section>

            <section className="space-y-4 mb-12">
              <h2 className="text-xl font-semibold text-[#FFD700]">Before you write</h2>
              <p className="text-white/80 leading-relaxed">
                For how scores are calculated, start with{" "}
                <Link href="/methodology" className="text-[#FFD700] hover:underline">
                  Methodology
                </Link>
                . For product background, see{" "}
                <Link href="/about" className="text-[#FFD700] hover:underline">
                  About
                </Link>
                . Privacy and account requests are covered in the{" "}
                <Link href="/privacy" className="text-[#FFD700] hover:underline">
                  Privacy Policy
                </Link>
                . Community averages on public pages come from signed-in ratings only; we
                do not invent counts or publish guest ratings as community scores.
              </p>
              <p className="text-white/80 leading-relaxed">
                We read every message sent to {ORGANIZATION_CONTACT_EMAIL}. Response time
                varies with volume. This page is for email contact — there is no web form
                and no phone line listed here on purpose.
              </p>
            </section>
          </article>
        </main>
      </HomeLayout>
    </>
  )
}
