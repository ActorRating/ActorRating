"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import type { RatedPerformanceSearchItem } from "@/lib/admin/radar-card-data"
import type { PerformanceOfTheWeekPayload } from "@/lib/performance-of-the-week/types"
import { PERFORMANCE_OF_THE_WEEK_PATH } from "@/lib/performance-of-the-week/constants"

type PinRow = {
  id: string
  weekStartKey: string
  performanceId: string
  note: string | null
  pinnedByEmail: string | null
  updatedAt: string
  performance: {
    id: string
    character: string | null
    actor: { id: string; name: string; slug: string | null }
    movie: {
      id: string
      title: string
      year: number
      slug: string | null
      posterUrl: string | null
    }
  }
}

type AdminState = {
  currentWeekStartKey: string
  weekStartKey: string
  resolved: PerformanceOfTheWeekPayload
  pins: PinRow[]
}

export default function PerformanceOfTheWeekAdminPanel() {
  const [weekStartKey, setWeekStartKey] = useState("")
  const [state, setState] = useState<AdminState | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [q, setQ] = useState("")
  const [searchItems, setSearchItems] = useState<RatedPerformanceSearchItem[]>([])
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState<RatedPerformanceSearchItem | null>(null)
  const [note, setNote] = useState("")

  const load = useCallback(async (key?: string) => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (key) params.set("weekStartKey", key)
      const res = await fetch(
        `/api/admin/performance-of-the-week?${params.toString()}`,
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `Failed (${res.status})`)
      setState(data as AdminState)
      setWeekStartKey(data.weekStartKey)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (q.trim().length < 2) {
      setSearchItems([])
      return
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const params = new URLSearchParams({ q: q.trim(), limit: "20" })
        const res = await fetch(`/api/admin/radar-cards/search?${params}`)
        const data = await res.json()
        if (!res.ok || cancelled) return
        setSearchItems((data.items as RatedPerformanceSearchItem[]) || [])
      } catch {
        if (!cancelled) setSearchItems([])
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q])

  async function pinSelected() {
    if (!selected || !weekStartKey) return
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      const res = await fetch("/api/admin/performance-of-the-week", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStartKey,
          actorId: selected.actorId,
          movieId: selected.movieId,
          note: note.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `Failed (${res.status})`)
      setMessage(
        `Pinned ${selected.actorName} in ${selected.movieTitle} for week ${weekStartKey}`,
      )
      setSelected(null)
      setQ("")
      setNote("")
      await load(weekStartKey)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  async function clearPin(key: string) {
    if (!confirm(`Clear pin for week ${key}? Auto-pick will apply.`)) return
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      const res = await fetch(
        `/api/admin/performance-of-the-week?weekStartKey=${encodeURIComponent(key)}`,
        { method: "DELETE" },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `Failed (${res.status})`)
      setMessage(`Cleared pin for ${key}`)
      await load(weekStartKey)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const resolved = state?.resolved

  return (
    <div className="space-y-8">
      {error ? (
        <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          {message}
        </p>
      ) : null}

      <section className="rounded-lg border border-border/70 bg-secondary/30 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-end gap-3 justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Current resolution</h2>
            <p className="text-sm text-muted-foreground">
              Weeks are Mon–Sun Europe/Istanbul. Without a pin, auto-pick uses most-rated
              recent performances (stable for the week via cache).
            </p>
          </div>
          <Link
            href={PERFORMANCE_OF_THE_WEEK_PATH}
            className="text-sm text-[#FFD700] hover:underline"
            target="_blank"
          >
            Open public page →
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs uppercase tracking-wider text-muted-foreground">
            Week start
          </label>
          <input
            type="date"
            value={weekStartKey}
            onChange={(e) => setWeekStartKey(e.target.value)}
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          />
          <button
            type="button"
            onClick={() => void load(weekStartKey)}
            className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary"
            disabled={loading}
          >
            Load
          </button>
          {state?.currentWeekStartKey ? (
            <button
              type="button"
              onClick={() => void load(state.currentWeekStartKey)}
              className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary"
            >
              This week ({state.currentWeekStartKey})
            </button>
          ) : null}
        </div>

        {loading && !resolved ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : resolved ? (
          <div className="rounded-md border border-border/60 bg-background/40 px-3 py-3 text-sm space-y-1">
            <p>
              <span className="text-muted-foreground">Source:</span>{" "}
              <span className="font-medium">{resolved.source}</span>
              <span className="text-muted-foreground"> · week </span>
              {resolved.weekStartKey}
            </p>
            <p className="font-medium text-foreground">
              {resolved.actorName} — {resolved.movieTitle} ({resolved.movieYear})
            </p>
            <p className="text-muted-foreground">
              {resolved.avgScore10 != null
                ? `${resolved.avgScore10}/10 · ${resolved.ratingCount} ratings`
                : "No community score yet"}
              {resolved.performanceId ? (
                <>
                  {" · "}
                  <span className="font-mono text-xs">{resolved.performanceId}</span>
                </>
              ) : null}
            </p>
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border border-border/70 bg-secondary/30 p-4 sm:p-5 space-y-4">
        <header>
          <h2 className="text-lg font-semibold text-foreground">Pin a performance</h2>
          <p className="text-sm text-muted-foreground">
            Search rated performances (same index as Radar Cards), then pin for the
            selected week.
          </p>
        </header>

        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search actor or movie…"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
        />

        {searching ? (
          <p className="text-xs text-muted-foreground">Searching…</p>
        ) : null}

        {searchItems.length > 0 ? (
          <ul className="max-h-64 overflow-auto divide-y divide-border/60 rounded-md border border-border/60">
            {searchItems.map((item) => {
              const active =
                selected?.actorId === item.actorId &&
                selected?.movieId === item.movieId
              return (
                <li key={`${item.actorId}:${item.movieId}`}>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-secondary/80 ${
                      active ? "bg-secondary" : ""
                    }`}
                  >
                    <span className="font-medium">{item.actorName}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      in {item.movieTitle} ({item.movieYear})
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {item.avgScore10 != null ? `${item.avgScore10}/10 · ` : ""}
                      {item.ratingCount} ratings
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}

        {selected ? (
          <div className="space-y-3 rounded-md border border-border/60 bg-background/40 p-3">
            <p className="text-sm">
              Selected:{" "}
              <span className="font-medium">
                {selected.actorName} in {selected.movieTitle} ({selected.movieYear})
              </span>
            </p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note (internal)"
              rows={2}
              maxLength={280}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={saving || !weekStartKey}
              onClick={() => void pinSelected()}
              className="rounded-md bg-[#FFD700] px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
            >
              {saving ? "Saving…" : `Pin for week ${weekStartKey || "…"}`}
            </button>
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border border-border/70 bg-secondary/30 p-4 sm:p-5 space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Recent pins</h2>
        {!state?.pins?.length ? (
          <p className="text-sm text-muted-foreground">No pins yet.</p>
        ) : (
          <ul className="divide-y divide-border/60 rounded-md border border-border/60">
            {state.pins.map((pin) => (
              <li
                key={pin.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {pin.weekStartKey}: {pin.performance.actor.name} —{" "}
                    {pin.performance.movie.title} ({pin.performance.movie.year})
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {pin.pinnedByEmail || "unknown"}
                    {pin.note ? ` · ${pin.note}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void clearPin(pin.weekStartKey)}
                  className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-secondary"
                >
                  Clear
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
