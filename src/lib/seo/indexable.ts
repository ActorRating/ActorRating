/**
 * Shared indexability gates for robots meta and sitemap generation.
 *
 * Rule: a URL may appear in a sitemap only when this module says it is
 * indexable. Page metadata must use the same helpers so sitemaps never
 * advertise noindex URLs.
 *
 * This module does not invent counts — callers pass real DB aggregates.
 */

import {
  isRatePageIndexable,
  type RatePageIndexabilityInput,
} from "@/lib/rate-page-seo"

export {
  isRatePageIndexable,
  MIN_COMMUNITY_RATINGS_FOR_INDEX,
  isMalformedMovieForSeo,
  type RatePageIndexabilityInput,
} from "@/lib/rate-page-seo"

/** Actor/movie catalog: ≥1 community rating OR ≥5 performances. */
export type EntityCatalogIndexabilityInput = {
  ratingCount: number
  performanceCount: number
}

/**
 * Same threshold historically used by actor/movie layouts and bulk sitemaps.
 * Pure — no DB. Callers supply real counts.
 */
export function isEntityCatalogIndexable(
  input: EntityCatalogIndexabilityInput,
): boolean {
  const ratings = Number.isFinite(input.ratingCount) ? input.ratingCount : 0
  const perfs = Number.isFinite(input.performanceCount)
    ? input.performanceCount
    : 0
  return ratings >= 1 || perfs >= 5
}

/** Allowlisted hub is indexable only when the movie row exists and is not a featurette. */
export function isHubPageIndexable(movieExistsAndNotFeaturette: boolean): boolean {
  return movieExistsAndNotFeaturette === true
}

/**
 * Rate URLs for priority.xml: indexable pages that performances-* will not list.
 * Prevents noindex URLs and duplicates with performances-1.xml (etc.).
 */
export function shouldIncludeRateUrlInPrioritySitemap(input: {
  rateIndexable: boolean
  /** True when generatePerformances would emit this URL. */
  listedInPerformancesSitemap: boolean
}): boolean {
  if (!input.rateIndexable) return false
  if (input.listedInPerformancesSitemap) return false
  return true
}

/** Convenience: rate-page indexability from the shared RatePageIndexabilityInput. */
export function isIndexableRatePage(input: RatePageIndexabilityInput): boolean {
  return isRatePageIndexable(input)
}
