/**
 * 98th Academy Awards (Oscars 2026) acting nominees — curated for rate-page
 * awards context when a matching Performance pair exists in the DB.
 *
 * Source (announced Jan 2026): Academy / press coverage mirrored in
 * OSCAR_2026_IMPLEMENTATION.md and scripts/check-oscar-2026-nominees.ts.
 * Do not invent nominees; extend only from verified announcements.
 */

import type { PerformanceAwardRecord } from "./types"

type Nominee = {
  actor: string
  movie: string
  category: string
}

const OSCAR_2026_ACTING_NOMINEES: Nominee[] = [
  // Best Actor
  { actor: "Timothée Chalamet", movie: "Marty Supreme", category: "Best Actor" },
  { actor: "Leonardo DiCaprio", movie: "One Battle After Another", category: "Best Actor" },
  { actor: "Ethan Hawke", movie: "Blue Moon", category: "Best Actor" },
  { actor: "Michael B. Jordan", movie: "Sinners", category: "Best Actor" },
  { actor: "Wagner Moura", movie: "The Secret Agent", category: "Best Actor" },
  // Best Actress
  { actor: "Jessie Buckley", movie: "Hamnet", category: "Best Actress" },
  { actor: "Rose Byrne", movie: "If I Had Legs I'd Kick You", category: "Best Actress" },
  { actor: "Kate Hudson", movie: "Song Sung Blue", category: "Best Actress" },
  { actor: "Renate Reinsve", movie: "Sentimental Value", category: "Best Actress" },
  { actor: "Emma Stone", movie: "Bugonia", category: "Best Actress" },
  // Best Supporting Actor
  { actor: "Benicio del Toro", movie: "One Battle After Another", category: "Best Supporting Actor" },
  { actor: "Jacob Elordi", movie: "Frankenstein", category: "Best Supporting Actor" },
  { actor: "Delroy Lindo", movie: "Sinners", category: "Best Supporting Actor" },
  { actor: "Sean Penn", movie: "One Battle After Another", category: "Best Supporting Actor" },
  { actor: "Stellan Skarsgård", movie: "Sentimental Value", category: "Best Supporting Actor" },
  // Best Supporting Actress
  { actor: "Elle Fanning", movie: "Sentimental Value", category: "Best Supporting Actress" },
  { actor: "Inga Ibsdotter Lilleaas", movie: "Sentimental Value", category: "Best Supporting Actress" },
  { actor: "Amy Madigan", movie: "Weapons", category: "Best Supporting Actress" },
  { actor: "Wunmi Mosaku", movie: "Sinners", category: "Best Supporting Actress" },
  { actor: "Teyana Taylor", movie: "One Battle After Another", category: "Best Supporting Actress" },
]

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ")
}

/** Map of `actorName|||movieTitle` → award rows for Oscar 2026 acting nominees. */
export const OSCAR_2026_AWARDS_BY_PAIR: ReadonlyMap<string, PerformanceAwardRecord[]> =
  (() => {
    const map = new Map<string, PerformanceAwardRecord[]>()
    for (const n of OSCAR_2026_ACTING_NOMINEES) {
      const key = `${norm(n.actor)}|||${norm(n.movie)}`
      const row: PerformanceAwardRecord = {
        award: "Academy Awards",
        category: n.category,
        year: 2026,
        kind: "nominated",
        sourceUrl: "https://www.oscars.org/",
      }
      const list = map.get(key)
      if (list) list.push(row)
      else map.set(key, [row])
    }
    return map
  })()
