import {
  hasIndexableRoleCharacter,
  isRatePageIndexable,
  isRatePageHttpResolvable,
  measureRatePageEditorialTextChars,
  MIN_COMMUNITY_RATINGS_FOR_INDEX,
  MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
  pickIndexableCharacter,
} from "../rate-page-seo"

const base = {
  movieSlug: "the-dark-knight-2008",
  movieTitle: "The Dark Knight",
  indexingCohort: 1,
  seededAggregateScore: 8.5,
  tier: "LEAD",
  character: "Bruce Wayne / Batman",
  ssrUniqueTextCharCount: MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
}

describe("isRatePageIndexable", () => {
  it("indexes non-MINOR roles with a named character regardless of rating count", () => {
    expect(MIN_COMMUNITY_RATINGS_FOR_INDEX).toBe(3)
    expect(isRatePageIndexable({ ...base, communityRatingCount: 0 })).toBe(true)
    expect(isRatePageIndexable({ ...base, communityRatingCount: 1 })).toBe(true)
    expect(isRatePageIndexable({ ...base, communityRatingCount: 3 })).toBe(true)
  })

  it("does not require editorial SSR text once unique content is present", () => {
    expect(MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX).toBe(800)
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 0,
        ssrUniqueTextCharCount: 350,
      }),
    ).toBe(true)
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 0,
        ssrUniqueTextCharCount: undefined,
      }),
    ).toBe(true)
  })

  it("keeps thin credits noindex (no usable character)", () => {
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 5,
        character: null,
      }),
    ).toBe(false)
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 5,
        character: "Unknown",
      }),
    ).toBe(false)
    expect(
      isRatePageIndexable({
        ...base,
        communityRatingCount: 5,
        character: "Self",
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

describe("pickIndexableCharacter / hasIndexableRoleCharacter", () => {
  it("skips empty, Unknown, and Self credits", () => {
    expect(pickIndexableCharacter([null, "", "Unknown", "Self", "Arthur"])).toBe("Arthur")
    expect(hasIndexableRoleCharacter("Arthur")).toBe(true)
    expect(hasIndexableRoleCharacter("Self - Archive Footage")).toBe(false)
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
