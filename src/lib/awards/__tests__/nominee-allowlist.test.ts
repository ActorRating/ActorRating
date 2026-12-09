import {
  getNomineeAllowlistEntry,
  isAwardsNomineeAllowlisted,
  NOMINEE_ALLOWLIST,
} from "@/lib/awards/nominee-allowlist"
import {
  isRatePageIndexable,
  MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
} from "@/lib/rate-page-seo"

describe("nominee-allowlist", () => {
  it("covers the SEO-spec Odyssey / Hail Mary / Obsession / Debut / Wild Horse pairs", () => {
    const keys = new Set(
      NOMINEE_ALLOWLIST.map((e) => `${e.movieSlug}/${e.actorSlug}`),
    )
    expect(keys.has("the-odyssey-2026/samantha-morton")).toBe(true)
    expect(keys.has("the-odyssey-2026/john-leguizamo")).toBe(true)
    expect(keys.has("project-hail-mary-2026/ryan-gosling")).toBe(true)
    expect(keys.has("obsession-2026/inde-navarrette")).toBe(true)
    expect(keys.has("the-debut-2026/julianne-moore")).toBe(true)
    expect(keys.has("wild-horse-nine-2026/john-malkovich")).toBe(true)
    expect(NOMINEE_ALLOWLIST.length).toBeGreaterThanOrEqual(6)
    expect(NOMINEE_ALLOWLIST.length).toBeLessThanOrEqual(20)
  })

  it("isAwardsNomineeAllowlisted matches slugs only", () => {
    expect(
      isAwardsNomineeAllowlisted("the-odyssey-2026", "samantha-morton"),
    ).toBe(true)
    expect(isAwardsNomineeAllowlisted("the-odyssey-2026", "nobody")).toBe(false)
  })

  it("getNomineeAllowlistEntry returns hub paths for SSR backlinks", () => {
    const entry = getNomineeAllowlistEntry(
      "the-odyssey-2026",
      "john-leguizamo",
    )
    expect(entry?.awardsHubPaths).toContain("/awards/golden-globes-2027")
    expect(entry?.nominationLine.length).toBeGreaterThan(20)
  })

  it("gates indexability with editorial length for allowlisted pairs", () => {
    expect(
      isRatePageIndexable({
        movieSlug: "the-odyssey-2026",
        movieTitle: "The Odyssey",
        actorSlug: "samantha-morton",
        indexingCohort: 1,
        seededAggregateScore: null,
        communityRatingCount: 1,
        tier: "SUPPORTING",
        ssrUniqueTextCharCount: MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX,
      }),
    ).toBe(true)
  })
})
