"use client"

import { FormEvent, useEffect, useId, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import {
  trackFeedbackCheckoutClick,
  trackFeedbackSubmit,
  trackFeedbackView,
} from "@/lib/analytics"
import {
  FEEDBACK_CRITERION_LABELS,
  FEEDBACK_EXAMPLE_NOTES,
  FEEDBACK_EXAMPLE_SCORES,
} from "@/lib/feedback/criteria"

type FormStatus = "idle" | "submitting" | "checkout_soon" | "error"

const FAQ = [
  {
    q: "What do I submit?",
    a: "A link to an unlisted YouTube, Vimeo, or Google Drive clip of your self-tape. File upload is not available in this first version — a shareable link is enough.",
  },
  {
    q: "What do I get back?",
    a: `A scored breakdown on ActorRating’s five craft criteria (${FEEDBACK_CRITERION_LABELS.join(", ")}) plus written notes, within 48 hours.`,
  },
  {
    q: "What if you can’t deliver?",
    a: "€12 is refunded if we can’t deliver your feedback within the promised window.",
  },
  {
    q: "Who reviews the clip?",
    a: "ActorRating — the same craft criteria used on the public scoreboard, applied to your self-tape with written notes.",
  },
] as const

const STEPS = [
  {
    n: "01",
    title: "Send your clip",
    body: "Paste a link to your unlisted self-tape and a little context for the role.",
  },
  {
    n: "02",
    title: "Checkout (€12)",
    body: "Pay once. You’re covered by a full refund if we can’t deliver.",
  },
  {
    n: "03",
    title: "Get the breakdown",
    body: "Within 48 hours: scores on the five craft criteria plus written notes.",
  },
] as const

export default function FeedbackPageClient({
  checkoutAvailable,
}: {
  checkoutAvailable: boolean
}) {
  const reduceMotion = useReducedMotion()
  const formId = useId()
  const [status, setStatus] = useState<FormStatus>("idle")
  const [message, setMessage] = useState("")
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [clipUrl, setClipUrl] = useState("")
  const [roleNotes, setRoleNotes] = useState("")
  const [consent, setConsent] = useState(false)

  useEffect(() => {
    trackFeedbackView({ checkout_available: checkoutAvailable })
  }, [checkoutAvailable])

  const fade = reduceMotion
    ? { initial: { opacity: 1 }, whileInView: { opacity: 1 } }
    : {
        initial: { opacity: 0, y: 8 },
        whileInView: { opacity: 1, y: 0 },
      }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setStatus("submitting")
    setMessage("")

    try {
      const res = await fetch("/api/feedback-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim() || undefined,
          clipUrl: clipUrl.trim(),
          roleNotes: roleNotes.trim() || undefined,
          consent,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        orderId?: string
        checkoutAvailable?: boolean
        checkoutUrl?: string
        message?: string
      }

      if (!res.ok) {
        setStatus("error")
        setMessage(data.error || "Could not submit your request")
        return
      }

      trackFeedbackSubmit({
        order_id: data.orderId,
        checkout_available: Boolean(data.checkoutAvailable),
      })

      if (data.checkoutAvailable && data.checkoutUrl) {
        trackFeedbackCheckoutClick({
          order_id: data.orderId,
          checkout_available: true,
        })
        window.location.assign(data.checkoutUrl)
        return
      }

      trackFeedbackCheckoutClick({
        order_id: data.orderId,
        checkout_available: false,
      })
      setStatus("checkout_soon")
      setMessage(data.message || "Checkout opening soon")
    } catch {
      setStatus("error")
      setMessage("Could not submit your request")
    }
  }

  const scrollToForm = () => {
    document.getElementById("feedback-form")?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    })
  }

  return (
    <div className="bg-black text-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(212,175,55,0.14), transparent 55%), linear-gradient(180deg, #0a0a0a 0%, #000 100%)",
          }}
        />
        <div className="relative mx-auto max-w-3xl px-5 pb-16 pt-10 sm:px-8 sm:pb-24 sm:pt-16">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FFD700]/80">
              ActorRating Feedback
            </p>
            <h1 className="[font-family:var(--font-cinzel),serif] text-3xl font-semibold tracking-tight text-white sm:text-5xl">
              Scored notes on your self-tape
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
              Submit a clip. Within 48 hours, get a breakdown on the five craft criteria
              plus written notes. €12 — refunded if we can&apos;t deliver.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToForm}
                className="inline-flex min-h-[44px] items-center justify-center rounded bg-[#FFD700] px-6 text-sm font-semibold text-black transition-opacity hover:opacity-90 active:opacity-90"
              >
                Get feedback — €12
              </button>
              <p className="text-sm text-white/45">Link your clip · results in 48h</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <motion.section
        className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20"
        {...fade}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: reduceMotion ? 0 : 0.35 }}
      >
        <h2 className="[font-family:var(--font-cinzel),serif] text-2xl font-semibold text-white sm:text-3xl">
          How it works
        </h2>
        <p className="mt-2 text-sm text-white/55">Three steps from clip to scored notes.</p>
        <ol className="mt-10 space-y-8">
          {STEPS.map((step) => (
            <li key={step.n} className="flex gap-4 sm:gap-6">
              <span className="mt-0.5 shrink-0 font-mono text-xs tracking-widest text-[#FFD700]/70">
                {step.n}
              </span>
              <div>
                <h3 className="text-lg font-medium text-white">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-white/65">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </motion.section>

      {/* Example breakdown */}
      <motion.section
        className="border-y border-white/10 bg-zinc-950/80"
        {...fade}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: reduceMotion ? 0 : 0.35 }}
      >
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="[font-family:var(--font-cinzel),serif] text-2xl font-semibold text-white sm:text-3xl">
              Sample breakdown
            </h2>
            <span className="rounded border border-[#FFD700]/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FFD700]">
              Example
            </span>
          </div>
          <p className="mt-2 text-sm text-white/55">
            Illustrative scores and notes — not a real review. Your feedback uses the same
            five criteria as the ActorRating scoreboard.
          </p>
          <ul className="mt-8 space-y-3">
            {FEEDBACK_EXAMPLE_SCORES.map((row) => (
              <li
                key={row.label}
                className="flex items-center justify-between gap-4 border-b border-white/8 py-2 text-sm"
              >
                <span className="text-white/80">{row.label}</span>
                <span className="tabular-nums font-medium text-[#FFD700]">{row.score.toFixed(1)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
              Example notes
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/70">{FEEDBACK_EXAMPLE_NOTES}</p>
          </div>
        </div>
      </motion.section>

      {/* Promise */}
      <motion.section
        className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-16"
        {...fade}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: reduceMotion ? 0 : 0.35 }}
      >
        <h2 className="[font-family:var(--font-cinzel),serif] text-2xl font-semibold text-white">
          48 hours or your money back
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/65">
          We deliver a scored breakdown and written notes within 48 hours of payment. If we
          can&apos;t, you get a full refund of the €12 fee.
        </p>
      </motion.section>

      {/* FAQ */}
      <motion.section
        className="border-t border-white/10"
        {...fade}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: reduceMotion ? 0 : 0.35 }}
      >
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
          <h2 className="[font-family:var(--font-cinzel),serif] text-2xl font-semibold text-white">
            FAQ
          </h2>
          <dl className="mt-8 space-y-6">
            {FAQ.map((item) => (
              <div key={item.q}>
                <dt className="text-sm font-medium text-white">{item.q}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-white/60">{item.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.section>

      {/* Form */}
      <section
        id="feedback-form"
        className="border-t border-white/10 bg-gradient-to-b from-zinc-950 to-black"
      >
        <div className="mx-auto max-w-xl px-5 py-14 sm:px-8 sm:py-20">
          <h2 className="[font-family:var(--font-cinzel),serif] text-2xl font-semibold text-white">
            Submit your clip
          </h2>
          <p className="mt-2 text-sm text-white/55">
            Link-only for now (YouTube / Vimeo / Drive). €12 after you continue to checkout.
          </p>

          {status === "checkout_soon" ? (
            <div
              className="mt-8 rounded border border-[#FFD700]/30 bg-[#FFD700]/5 px-4 py-5 text-sm text-white/80"
              role="status"
            >
              <p className="font-medium text-[#FFD700]">Checkout opening soon</p>
              <p className="mt-2 text-white/65">
                Your request was saved. We&apos;ll open payment shortly — watch your email
                for next steps, or check back here.
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
              <div>
                <label htmlFor={`${formId}-email`} className="block text-xs font-medium text-white/70">
                  Email <span className="text-[#FFD700]">*</span>
                </label>
                <input
                  id={`${formId}-email`}
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={status === "submitting"}
                  className="mt-1.5 min-h-[44px] w-full rounded border border-white/15 bg-black px-3 text-[15px] text-white placeholder:text-white/30 focus:border-[#FFD700]/50 focus:outline-none"
                  placeholder="you@email.com"
                />
              </div>

              <div>
                <label htmlFor={`${formId}-name`} className="block text-xs font-medium text-white/70">
                  Name <span className="text-white/35">(optional)</span>
                </label>
                <input
                  id={`${formId}-name`}
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={status === "submitting"}
                  className="mt-1.5 min-h-[44px] w-full rounded border border-white/15 bg-black px-3 text-[15px] text-white placeholder:text-white/30 focus:border-[#FFD700]/50 focus:outline-none"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label htmlFor={`${formId}-clip`} className="block text-xs font-medium text-white/70">
                  Clip URL <span className="text-[#FFD700]">*</span>
                </label>
                <input
                  id={`${formId}-clip`}
                  type="url"
                  required
                  value={clipUrl}
                  onChange={(e) => setClipUrl(e.target.value)}
                  disabled={status === "submitting"}
                  className="mt-1.5 min-h-[44px] w-full rounded border border-white/15 bg-black px-3 text-[15px] text-white placeholder:text-white/30 focus:border-[#FFD700]/50 focus:outline-none"
                  placeholder="https://…"
                />
                <p className="mt-1.5 text-xs text-white/40">
                  Unlisted YouTube, Vimeo, or Google Drive link.
                </p>
              </div>

              <div>
                <label htmlFor={`${formId}-notes`} className="block text-xs font-medium text-white/70">
                  Role / notes <span className="text-white/35">(optional)</span>
                </label>
                <textarea
                  id={`${formId}-notes`}
                  rows={3}
                  value={roleNotes}
                  onChange={(e) => setRoleNotes(e.target.value)}
                  disabled={status === "submitting"}
                  className="mt-1.5 w-full rounded border border-white/15 bg-black px-3 py-2.5 text-[15px] text-white placeholder:text-white/30 focus:border-[#FFD700]/50 focus:outline-none"
                  placeholder="Character, sides, what you want noted…"
                />
              </div>

              <label className="flex items-start gap-3 text-sm text-white/70">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  disabled={status === "submitting"}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-white/30 bg-black accent-[#FFD700]"
                  required
                />
                <span>
                  I agree to share this clip with ActorRating for paid feedback.{" "}
                  <span className="text-[#FFD700]">*</span>
                </span>
              </label>

              <button
                type="submit"
                disabled={status === "submitting"}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded bg-[#FFD700] px-6 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {status === "submitting"
                  ? "Saving…"
                  : checkoutAvailable
                    ? "Continue to checkout — €12"
                    : "Request feedback — €12"}
              </button>

              {!checkoutAvailable ? (
                <p className="text-center text-xs text-white/40">
                  Checkout is not live yet — we&apos;ll still save your request.
                </p>
              ) : null}

              {status === "error" && message ? (
                <p className="text-sm text-red-400" role="alert">
                  {message}
                </p>
              ) : null}
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
