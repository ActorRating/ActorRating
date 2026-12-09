/**
 * @jest-environment node
 *
 * Guard: page robots meta and performances-sitemap eligibility must share
 * the same isRatePageIndexable predicate (no silent drift).
 */

import { buildRatePageMetadata } from "@/lib/rate-page-metadata"
import {
  isRatePageIndexable,
  type RatePageIndexabilityInput,
} from "@/lib/rate-page-seo"
import { isIndexableRatePage } from "@/lib/seo/indexable"

function robotsAllowsIndex(robots: unknown): boolean {
  if (robots == null) return true
  if (typeof robots === "string") return !/\bnoindex\b/i.test(robots)
  if (typeof robots === "object" && robots !== null && "index" in robots) {
    return (robots as { index?: boolean }).index !== false
  }
  return true
}

describe("rate page robots ↔ sitemap indexability parity", () => {
  const cases: Array<{ name: string; input: RatePageIndexabilityInput }> = [
    {
      name: "major role with character, zero ratings",
      input: {
        movieSlug: "heat-1995",
        movieTitle: "Heat",
        indexingCohort: 1,
        seededAggregateScore: null,
        communityRatingCount: 0,
        tier: "LEAD",
        character: "Neil McCauley",
      },
    },
    {
      name: "major role with character, 3+ ratings",
      input: {
        movieSlug: "heat-1995",
        movieTitle: "Heat",
        indexingCohort: 1,
        seededAggregateScore: 8.1,
        communityRatingCount: 5,
        tier: "SUPPORTING",
        character: "Vincent Hanna",
      },
    },
    {
      name: "MINOR stays noindex",
      input: {
        movieSlug: "heat-1995",
        movieTitle: "Heat",
        indexingCohort: 1,
        seededAggregateScore: null,
        communityRatingCount: 10,
        tier: "MINOR",
        character: "Waiter",
      },
    },
    {
      name: "thin credit without character",
      input: {
        movieSlug: "heat-1995",
        movieTitle: "Heat",
        indexingCohort: 1,
        seededAggregateScore: null,
        communityRatingCount: 4,
        tier: "LEAD",
        character: null,
      },
    },
    {
      name: "malformed movie slug",
      input: {
        movieSlug: "-2019",
        movieTitle: "Untitled",
        indexingCohort: 0,
        seededAggregateScore: null,
        communityRatingCount: 0,
        tier: "LEAD",
        character: "Someone",
      },
    },
  ]

  for (const { name, input } of cases) {
    it(name, () => {
      const predicate = isRatePageIndexable(input)
      expect(isIndexableRatePage(input)).toBe(predicate)

      const metadata = buildRatePageMetadata({
        actor: {
          id: "a1",
          name: "Test Actor",
          slug: "test-actor",
          imageUrl: null,
        },
        movie: {
          id: "m1",
          title: input.movieTitle ?? "Movie",
          year: 1995,
          slug: input.movieSlug ?? "movie",
          posterUrl: null,
          indexingCohort: input.indexingCohort ?? 0,
        },
        communityRatingCount: input.communityRatingCount,
        tier: input.tier ?? null,
        character: input.character ?? null,
        seededAggregateScore: input.seededAggregateScore ?? null,
        editorialOverview: null,
        editorialScoreAnalysis: null,
        editorialCommunityTake: null,
        editorialNotableMoments: null,
        editorialWordCount: 0,
        editorialPublished: false,
      })

      expect(robotsAllowsIndex(metadata.robots)).toBe(predicate)
    })
  }
})
