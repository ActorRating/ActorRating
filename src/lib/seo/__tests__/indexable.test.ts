/**
 * @jest-environment node
 */

import {
  isEntityCatalogIndexable,
  isHubPageIndexable,
  isIndexableRatePage,
  shouldIncludeRateUrlInPrioritySitemap,
} from "@/lib/seo/indexable"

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

  it("rate pages defer to isRatePageIndexable (≥2 community, non-MINOR)", () => {
    const base = {
      movieSlug: "heat-1995",
      movieTitle: "Heat",
      indexingCohort: 1,
      seededAggregateScore: null as number | null,
      tier: "LEAD",
    }
    expect(isIndexableRatePage({ ...base, communityRatingCount: 1 })).toBe(false)
    expect(isIndexableRatePage({ ...base, communityRatingCount: 2 })).toBe(true)
    expect(
      isIndexableRatePage({ ...base, communityRatingCount: 5, tier: "MINOR" }),
    ).toBe(false)
  })

  it("priority rate URLs: indexable and not already in performances sitemap", () => {
    expect(
      shouldIncludeRateUrlInPrioritySitemap({
        rateIndexable: true,
        listedInPerformancesSitemap: true,
      }),
    ).toBe(false)
    expect(
      shouldIncludeRateUrlInPrioritySitemap({
        rateIndexable: false,
        listedInPerformancesSitemap: false,
      }),
    ).toBe(false)
    expect(
      shouldIncludeRateUrlInPrioritySitemap({
        rateIndexable: true,
        listedInPerformancesSitemap: false,
      }),
    ).toBe(true)
  })
})
