/**
 * Durable editorial character corrections that survive TMDB cast re-sync.
 * Key: `${actorSlug}::${movieSlug}` → corrected character name.
 *
 * movie-ingestion applies these whenever it writes Performance.character.
 * Pair with an idempotent data migration when correcting an existing row.
 */

export const PERFORMANCE_CHARACTER_OVERRIDES: Readonly<Record<string, string>> = {
  // TMDB billed Theron as Circe; cast/editorial consensus is Calypso.
  "charlize-theron::the-odyssey-2026": "Calypso",
}

export function performanceCharacterOverrideKey(
  actorSlug: string,
  movieSlug: string,
): string {
  return `${actorSlug}::${movieSlug}`
}

/** Prefer a durable override when present; otherwise keep the TMDB/seed value. */
export function resolvePerformanceCharacter(
  actorSlug: string | null | undefined,
  movieSlug: string | null | undefined,
  tmdbOrSeedCharacter: string | null,
): string | null {
  const a = actorSlug?.trim()
  const m = movieSlug?.trim()
  if (a && m) {
    const override = PERFORMANCE_CHARACTER_OVERRIDES[performanceCharacterOverrideKey(a, m)]
    if (override) return override
  }
  return tmdbOrSeedCharacter
}
