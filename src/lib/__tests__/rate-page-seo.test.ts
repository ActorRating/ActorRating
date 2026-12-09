import {
  isRatePageIndexable,
  isRatePageHttpResolvable,
  measureRatePageEditorialTextChars,
  MIN_COMMUNITY_RATINGS_FOR_INDEX,
  MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
} from "../rate-page-seo"

const base = {
  movieSlug: "the-dark-knight-2008",
  movieTitle: "The Dark Knight",
  indexingCohort: 1,
  seededAggregateScore: 8.5,
  tier: "LEAD",
  ssrUniqueTextCharCount: MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
}

describe("isRatePageIndexable", () => {
  it("requires at least three signed-in ratings", () => {
    expect(MIN_COMMUNITY_RATINGS_FOR_INDEX).toBe(3)
    expect(isRatePageIndexable({ ...base, communityRatingCount: 0 })).toBe(false)
    expect(isRatePageIndexable({ ...base, communityRatingCount: 1 })).toBe(false)
    expect(isRatePageIndexable({ ...base, communityRatingCount: 2 })).toBe(false)
    expect(isRatePageIndexable({ ...base, communityRatingCount: 3 })).toBe(true)
  })

  it("does not require editorial SSR text once the signed-in count gate passes", () => {
    expect(MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX).toBe(800)
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 5,
        ssrUniqueTextCharCount: 350,
      }),
    ).toBe(true)
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 5,
        ssrUniqueTextCharCount: undefined,
      }),
    ).toBe(true)
  })

  it("indexes awards nominees at ≥1 signed-in when editorial ≥800 chars", () => {
    const nominee = {
      ...base,
      movieSlug: "the-odyssey-2026",
      movieTitle: "The Odyssey",
      actorSlug: "samantha-morton",
      communityRatingCount: 1,
      ssrUniqueTextCharCount: MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
      tier: "SUPPORTING",
    }
    expect(isRatePageIndexable(nominee)).toBe(true)
    expect(
      isRatePageIndexable({
        ...nominee,
        ssrUniqueTextCharCount: MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX - 1,
      }),
    ).toBe(false)
    expect(
      isRatePageIndexable({
        ...nominee,
        communityRatingCount: 0,
      }),
    ).toBe(false)
    expect(
      isRatePageIndexable({
        ...nominee,
        movieSlug: "some-other-2026",
        actorSlug: "samantha-morton",
      }),
    ).toBe(false)
  })

  it("does not index seeded-only pages without enough signed-in ratings", () => {
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 0,
        seededAggregateScore: 9.1,
        indexingCohort: 1,
      }),
    ).toBe(false)
  })

  it("rejects MINOR tier and malformed slugs", () => {
    expect(isRatePageIndexable({ ...base, communityRatingCount: 5, tier: "MINOR" })).toBe(false)
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 5,
        movieSlug: "-2019",
        movieTitle: "Untitled",
      }),
    ).toBe(false)
  })
})

describe("measureRatePageEditorialTextChars", () => {
  it("counts published editorial body only", () => {
    const body = "x".repeat(900)
    expect(
      measureRatePageEditorialTextChars({
        editorialPublished: true,
        overview: body,
        scoreAnalysis: "",
        communityTake: "",
        notableMoments: "",
      }),
    ).toBe(900)
    expect(
      measureRatePageEditorialTextChars({
        editorialPublished: false,
        overview: body,
      }),
    ).toBe(0)
  })
})

describe("isRatePageHttpResolvable", () => {
  it("rejects coming-soon and self/archive-only credits", () => {
    expect(
      isRatePageHttpResolvable({
        movieOk: true,
        comingSoon: false,
        selfOrArchiveOnly: false,
      }),
    ).toBe(true)
    expect(
      isRatePageHttpResolvable({
        movieOk: true,
        comingSoon: true,
        selfOrArchiveOnly: false,
      }),
    ).toBe(false)
    expect(
      isRatePageHttpResolvable({
        movieOk: true,
        comingSoon: false,
        selfOrArchiveOnly: true,
      }),
    ).toBe(false)
  })
})
