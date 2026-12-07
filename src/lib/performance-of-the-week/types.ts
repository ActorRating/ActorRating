export type PerformanceOfTheWeekSource = "pinned" | "auto" | "fallback"

export type PerformanceOfTheWeekPayload = {
  weekStartKey: string
  weekStartIso: string
  weekEndIso: string
  timezone: string
  source: PerformanceOfTheWeekSource
  performanceId: string | null
  actorId: string
  movieId: string
  actorName: string
  actorSlug: string | null
  actorImageUrl: string | null
  movieTitle: string
  movieYear: number
  movieSlug: string | null
  moviePosterUrl: string | null
  character: string | null
  /** Community average 0–10 (signed-in ratings); null when none. */
  avgScore10: number | null
  /** Signed-in rating count. */
  ratingCount: number
  rateHref: string
}
