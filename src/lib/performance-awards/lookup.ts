import { OSCAR_2026_AWARDS_BY_PAIR } from "./oscar-2026"
import type { PerformanceAwardRecord } from "./types"

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ")
}

/**
 * Look up curated awards/nominations for an actor+movie pair.
 * Returns [] when no verified data exists — callers must not invent rows.
 */
export function lookupPerformanceAwards(
  actorName: string,
  movieTitle: string,
): PerformanceAwardRecord[] {
  const key = `${norm(actorName)}|||${norm(movieTitle)}`
  const fromOscar = OSCAR_2026_AWARDS_BY_PAIR.get(key)
  if (!fromOscar?.length) return []
  return fromOscar.map((r) => ({ ...r }))
}
