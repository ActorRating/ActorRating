"use client"

import { FormEvent, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { useSession } from "@/components/providers/SessionProvider"

type Status = "collapsed" | "form" | "submitting" | "done" | "error"

/**
 * Unobtrusive ActorRating Plus waitlist CTA for rate pages.
 * Client-only; posts to /api/plus-reservations. No billing.
 */
export default function PlusReserveBanner() {
  const pathname = usePathname()
  const { user } = useSession()
  const [status, setStatus] = useState<Status>("collapsed")
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (user?.email) {
      setEmail(user.email)
    }
  }, [user?.email])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setStatus("submitting")
    setMessage("")
    try {
      const res = await fetch("/api/plus-reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          sourcePath: pathname || null,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setStatus("error")
        setMessage(data.error || "Could not reserve a spot")
        return
      }
      setStatus("done")
    } catch {
      setStatus("error")
      setMessage("Could not reserve a spot")
    }
  }

  return (
    <aside
      className="mx-auto max-w-3xl px-4 py-3 text-center text-sm text-zinc-400"
      aria-label="ActorRating Plus waitlist"
    >
      {status === "done" ? (
        <p className="text-emerald-400">You&apos;re on the list</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <p className="text-zinc-500">
              ActorRating Plus · €19/yr · coming soon
            </p>
            {status === "collapsed" ? (
              <button
                type="button"
                onClick={() => setStatus("form")}
                className="rounded border border-zinc-700 px-3 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
              >
                Reserve
              </button>
            ) : null}
          </div>

          {status === "form" || status === "submitting" || status === "error" ? (
            <form
              onSubmit={onSubmit}
              className="mt-3 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center"
            >
              <label className="sr-only" htmlFor="plus-reserve-email">
                Email
              </label>
              <input
                id="plus-reserve-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                disabled={status === "submitting"}
                className="min-h-[40px] min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-950 px-3 text-[15px] text-white placeholder:text-zinc-600 sm:max-w-xs"
                autoComplete="email"
              />
              <button
                type="submit"
                disabled={status === "submitting"}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded bg-[#FFD700] px-4 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {status === "submitting" ? "Reserving…" : "Submit"}
              </button>
            </form>
          ) : null}

          {status === "error" && message ? (
            <p className="mt-2 text-sm text-red-400">{message}</p>
          ) : null}
        </>
      )}
    </aside>
  )
}
