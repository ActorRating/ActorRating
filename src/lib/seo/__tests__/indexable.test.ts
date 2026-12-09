/**
 * @jest-environment node
 */

import {
  isEntityCatalogIndexable,
  isHubPageIndexable,
  isIndexableRatePage,
  shouldIncludeRateUrlInPrioritySitemap,
} from "@/lib/seo/indexable"
import { MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX } from "@/lib/rate-page-seo"

describe("shared indexable helpers", () => {
  it("entity catalog: rating OR ≥5 performances", () => {
    expect(isEntityCatalogIndexable({ ratingCount: 1, performanceCount: 0 })).toBe(true)
    expect(isEntityCatalogIndexable({ ratingCount: 0, performanceCount: 5 })).toBe(true)
    expect(isEntityCatalogIndexable({ ratingCount: 0, performanceCount: 4 })).toBe(false)
    expect(isEntityCatalogIndexable({ ratingCount: 0, performanceCount: 0 })).toBe(false)
  })

  it("hub indexable only when movie exists", () => {
    expect(isHubPageIndexable(true)).toBe(true)
    expect(isHubPageIndexable(false)).toBe(false)
  })

  it("rate pages defer to isRatePageIndexable (non-MINOR + named role)", () => {
    const base = {
      movieSlug: "heat-1995",
      movieTitle: "Heat",
      indexingCohort: 1,
      seededAggregateScore: null as number | null,
      tier: "LEAD",
      character: "Neil McCauley",
      ssrUniqueTextCharCount: MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
    }
    expect(isIndexableRatePage({ ...base, communityRatingCount: 0 })).toBe(true)
    expect(isIndexableRatePage({ ...base, communityRatingCount: 3 })).toBe(true)
    expect(
      isIndexableRatePage({ ...base, communityRatingCount: 5, tier: "MINOR" }),
    ).toBe(false)
    expect(
      isIndexableRatePage({
        ...base,
        communityRatingCount: 5,
        character: null,
      }),
    ).toBe(false)
  })

  it("priority rate URLs: resolvable, indexable, and not already in performances sitemap", () => {
    expect(
      shouldIncludeRateUrlInPrioritySitemap({
        rateIndexable: true,
        listedInPerformancesSitemap: true,
        pageResolves: true,
      }),
    ).toBe(false)
    expect(
      shouldIncludeRateUrlInPrioritySitemap({
        rateIndexable: false,
        listedInPerformancesSitemap: false,
        pageResolves: true,
      }),
    ).toBe(false)
    expect(
      shouldIncludeRateUrlInPrioritySitemap({
        rateIndexable: true,
        listedInPerformancesSitemap: false,
        pageResolves: false,
      }),
    ).toBe(false)
    expect(
      shouldIncludeRateUrlInPrioritySitemap({
        rateIndexable: true,
        listedInPerformancesSitemap: false,
        pageResolves: true,
      }),
    ).toBe(true)
  })
})
