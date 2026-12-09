/**
 * Rate-page SEO helpers: malformed URL detection + indexability gate.
 *
 * Indexable when:
 *   signedInRatingCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX (signed-in only)
 *   && tier !== 'MINOR'
 *   && !malformed
 *
 * Exception — awards nominee allowlist ({@link isAwardsNomineeAllowlisted}):
 *   signedIn >= 1 AND published editorial chars >= MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX
 *   (still rejects MINOR / malformed). Does **not** lower the global threshold.
 *
 * `communityRatingCount` on RatePageIndexabilityInput is the signed-in Rating
 * count for the pair (userId IS NOT NULL) — same basis as getCommunityStatsForPair.
 * Guest ratings do not count. Single-rating and seeded-only pages stay
 * live/rateable but are noindex until the signed-in count gate passes.
 * MINOR-tier performances stay live/rateable but are noindex.
 *
 * Canonical tier for a pair must be resolved via `pickCanonicalPerformanceSeoMeta`
 * (or the matching SQL ORDER BY) — never an arbitrary Performance row.
 */

import { isAwardsNomineeAllowlisted } from "@/lib/awards/nominee-allowlist"

/** Minimum signed-in ratings before a /rate page is indexable. */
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
  /** Required for the awards-nominee allowlist path. */
  actorSlug?: string | null | undefined
  indexingCohort: number | null | undefined
  seededAggregateScore: number | null | undefined
  /**
   * Signed-in Rating rows for the pair (userId not null).
   * Name kept for call-site compatibility; guests must not be included.
   */
  communityRatingCount: number
  /** Performance billing tier; MINOR is never indexable. */
  tier: string | null | undefined
  /**
   * Published editorial body length (non-boilerplate). Required (≥800) for the
   * nominee-allowlist exception; ignored when the global ≥3 gate already passes.
   */
  ssrUniqueTextCharCount?: number
}

/**
 * Returns true when the rate page should be indexable (no robots noindex).
 */
export function isRatePageIndexable(input: RatePageIndexabilityInput): boolean {
  if (isMalformedMovieForSeo(input.movieSlug, input.movieTitle)) return false
  if (!input.tier || input.tier === "MINOR") return false

  if (input.communityRatingCount >= MIN_COMMUNITY_RATINGS_FOR_INDEX) {
    return true
  }

  // Nominee allowlist: ≥1 signed-in + enough published editorial.
  if (
    isAwardsNomineeAllowlisted(input.movieSlug, input.actorSlug) &&
    input.communityRatingCount >= 1 &&
    (input.ssrUniqueTextCharCount ?? 0) >= MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX
  ) {
    return true
  }

  return false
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
