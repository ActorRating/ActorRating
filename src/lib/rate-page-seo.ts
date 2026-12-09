/**
 * Rate-page SEO helpers: malformed URL detection + indexability gate.
 *
 * Indexable when:
 *   tier !== 'MINOR' (LEAD / SUPPORTING)
 *   && !malformed movie
 *   && has real unique content: a named role/character credit (not empty,
 *      Unknown, or Self/archive) for a real film title
 *
 * Optional enrichment blocks (awards, other rated roles, best-performances
 * hub) are rendered on the page when DB/data backs them — they are not
 * additional indexability gates.
 *
 * MINOR-tier and thin credits (no usable character) stay live/rateable but
 * noindex. Signed-in rating count is no longer an indexability requirement
 * (community score display still uses its own ≥3 gate).
 *
 * Canonical tier for a pair must be resolved via `pickCanonicalPerformanceSeoMeta`
 * (or the matching SQL ORDER BY) — never an arbitrary Performance row.
 */

import { isSelfOrArchiveCredit } from "@/lib/non-rateable"

/**
 * Historical minimum signed-in ratings formerly used for indexability.
 * Still referenced by community-stats / hub ranking copy; not by
 * {@link isRatePageIndexable}.
 */
export const MIN_COMMUNITY_RATINGS_FOR_INDEX = 3

/**
 * Historical editorial-body threshold (kept for callers/tests that still measure
 * unique SSR text). Not used by {@link isRatePageIndexable}.
 */
export const MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX = 800

/** Slugs like "-2019" or "-2019-abc123" from empty titles. */
const MALFORMED_MOVIE_SLUG_RE = /^-\d{4}(-[a-z0-9]+)?$/i

export function isMalformedMovieForSeo(
  slug: string | null | undefined,
  title: string | null | undefined,
): boolean {
  const t = (title ?? "").trim()
  if (!t) return true
  const s = (slug ?? "").trim()
  if (!s) return false
  return MALFORMED_MOVIE_SLUG_RE.test(s)
}

/**
 * Pick the first usable character credit for unique-content indexing.
 * Skips empty, "Unknown", and Self/archive-footage credits.
 */
export function pickIndexableCharacter(
  characters: Array<string | null | undefined>,
): string | null {
  for (const raw of characters) {
    const t = typeof raw === "string" ? raw.trim() : ""
    if (!t) continue
    if (t.toLowerCase() === "unknown") continue
    if (isSelfOrArchiveCredit(t)) continue
    return t
  }
  return null
}

/** True when the credit is a real role name suitable for unique SSR content. */
export function hasIndexableRoleCharacter(
  character: string | null | undefined,
): boolean {
  return pickIndexableCharacter([character]) != null
}

/**
 * Character length of published editorial sections (non-boilerplate SSR body).
 * Whitespace collapsed. Returns 0 when editorial is missing or unpublished.
 */
export function measureRatePageEditorialTextChars(input: {
  editorialPublished?: boolean
  overview?: string | null
  scoreAnalysis?: string | null
  communityTake?: string | null
  notableMoments?: string | null
}): number {
  if (!input.editorialPublished) return 0
  const parts = [
    input.overview,
    input.scoreAnalysis,
    input.communityTake,
    input.notableMoments,
  ]
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter(Boolean)
  if (parts.length === 0) return 0
  return parts.join(" ").replace(/\s+/g, " ").trim().length
}

export type RatePageIndexabilityInput = {
  movieSlug: string | null | undefined
  movieTitle: string | null | undefined
  indexingCohort: number | null | undefined
  seededAggregateScore: number | null | undefined
  /**
   * Signed-in Rating rows for the pair (userId not null).
   * Kept for call-site compatibility / diagnostics; not an indexability gate.
   */
  communityRatingCount: number
  /** Performance billing tier; MINOR is never indexable. */
  tier: string | null | undefined
  /**
   * Canonical character credit for the pair. Required for the unique-content
   * indexability gate (named role + film).
   */
  character: string | null | undefined
  /**
   * Optional non-boilerplate SSR text length (usually published editorial body).
   * Retained for call-site compatibility; ignored by the indexability gate.
   */
  ssrUniqueTextCharCount?: number
}

/**
 * Returns true when the rate page should be indexable (no robots noindex).
 * Shared by page metadata and sitemap emitters — keep them in lockstep.
 */
export function isRatePageIndexable(input: RatePageIndexabilityInput): boolean {
  if (isMalformedMovieForSeo(input.movieSlug, input.movieTitle)) return false
  if (!input.tier || input.tier === "MINOR") return false
  if (!hasIndexableRoleCharacter(input.character)) return false
  return true
}

/**
 * Gates that decide whether `/rate/[movie]/[actor]` returns HTTP 200 (vs notFound).
 * Sitemap emitters must use this so priority/performances never advertise 404s
 * (e.g. Self / archive-footage credits on documentaries).
 */
export type RatePageResolvableInput = {
  /** Movie exists and is not a featurette. */
  movieOk: boolean
  /** Coming-soon titles are not rateable yet. */
  comingSoon: boolean
  /** True when every non-empty character credit is Self / archive footage. */
  selfOrArchiveOnly: boolean
}

export function isRatePageHttpResolvable(input: RatePageResolvableInput): boolean {
  if (!input.movieOk) return false
  if (input.comingSoon) return false
  if (input.selfOrArchiveOnly) return false
  return true
}
