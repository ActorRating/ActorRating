/** Curated award / nomination facts for rate-page SSR (no fabricated rows). */

export type PerformanceAwardKind = "won" | "nominated"

export type PerformanceAwardRecord = {
  /** Display name of the award body / ceremony. */
  award: string
  /** Category label, e.g. "Best Actor". */
  category: string
  /** Ceremony year (award year), when known. */
  year?: number
  kind: PerformanceAwardKind
  /** Optional source URL for editors; not required on the page. */
  sourceUrl?: string
}

export type PerformanceAwardLookupKey = {
  /** Lowercase trimmed actor name. */
  actorName: string
  /** Lowercase trimmed movie title (no year). */
  movieTitle: string
}
