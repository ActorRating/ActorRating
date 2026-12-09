/**
 * Curated TMDB movie IDs for 2026 awards-season films that must exist in the
 * catalog so /awards hubs and /rate pages can link to real /movies/[slug] URLs.
 *
 * Why these 404'd: daily catalog sync only pulls now-playing, recent (default
 * 14 days), and upcoming windows. These titles released earlier in 2026 and
 * fell out of that window (or never cleared the popularity quota) without
 * ever being ingested.
 *
 * Citations (TMDB):
 * - The Invite — https://www.themoviedb.org/movie/950028-the-invite
 * - Digger — https://www.themoviedb.org/movie/1248832-digger
 * - Disclosure Day — https://www.themoviedb.org/movie/1275779-disclosure-day
 * - The Drama — https://www.themoviedb.org/movie/1325734-the-drama
 *
 * Expected slugs (createMovieSlug): the-invite-2026, digger-2026,
 * disclosure-day-2026, the-drama-2026.
 */

export type AwardsFilmTmdbEntry = {
  tmdbId: number
  /** Canonical English title for docs/logs (TMDB may still win on ingest). */
  title: string
  year: number
  /** Expected site slug after ingest; assert in tests, not used for routing. */
  expectedSlug: string
  /** Primary acting-nominee names referenced by SEO coverage (informational). */
  notedNominees: string[]
  sourceUrl: string
}

export const AWARDS_FILM_TMDB_ENTRIES: readonly AwardsFilmTmdbEntry[] = [
  {
    tmdbId: 950028,
    title: "The Invite",
    year: 2026,
    expectedSlug: "the-invite-2026",
    notedNominees: ["Olivia Wilde", "Seth Rogen", "Penélope Cruz", "Edward Norton"],
    sourceUrl: "https://www.themoviedb.org/movie/950028-the-invite",
  },
  {
    tmdbId: 1248832,
    title: "Digger",
    year: 2026,
    expectedSlug: "digger-2026",
    // Spec paired Seth Rogen with digger-2026; TMDB cast is led by Tom Cruise.
    // Rogen's Globes/CCA pair is The Invite (above). Keep Digger for awards hubs.
    notedNominees: ["Tom Cruise", "Riz Ahmed", "Sandra Hüller"],
    sourceUrl: "https://www.themoviedb.org/movie/1248832-digger",
  },
  {
    tmdbId: 1275779,
    title: "Disclosure Day",
    year: 2026,
    expectedSlug: "disclosure-day-2026",
    notedNominees: ["Emily Blunt", "Josh O'Connor", "Colin Firth"],
    sourceUrl: "https://www.themoviedb.org/movie/1275779-disclosure-day",
  },
  {
    tmdbId: 1325734,
    title: "The Drama",
    year: 2026,
    expectedSlug: "the-drama-2026",
    notedNominees: ["Zendaya", "Robert Pattinson"],
    sourceUrl: "https://www.themoviedb.org/movie/1325734-the-drama",
  },
] as const

export const AWARDS_FILM_TMDB_IDS: readonly number[] = AWARDS_FILM_TMDB_ENTRIES.map(
  (e) => e.tmdbId,
)

export function isAwardsFilmTmdbId(tmdbId: number): boolean {
  return AWARDS_FILM_TMDB_IDS.includes(tmdbId)
}
