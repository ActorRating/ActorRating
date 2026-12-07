import { syncEditorialCommunityNumbers } from "@/lib/editorial/sync-editorial-community-numbers"

const sections = {
  overview:
    "Robert De Niro as Travis Bickle in Taxi Driver (1976) gives raters a clear craft target. Community scores currently sit near 9.6/10, which places the work among stronger rated turns.",
  scoreAnalysis: "The radar lean is clearest in Screen Presence.",
  communityTake:
    "Only 2 community ratings have landed so far, so treat the average as an early read. The headline community average is 9.6/10 across Emotional Range & Depth.",
  notableMoments: "Watch for craft tells without spoiling story turns.",
}

describe("syncEditorialCommunityNumbers", () => {
  it("rewrites stale avg/count to live signed-in stats", () => {
    const synced = syncEditorialCommunityNumbers(sections, { avg10: 9.8, count: 4 })
    expect(synced.overview).toContain("sit near 9.8/10")
    expect(synced.overview).not.toContain("9.6/10")
    expect(synced.communityTake).toContain("Only 4 community ratings have landed so far")
    expect(synced.communityTake).toContain("headline community average is 9.8/10")
    expect(synced.communityTake).not.toContain("Only 2 community")
  })

  it("strips concrete averages when live sample is below the public-score gate", () => {
    const synced = syncEditorialCommunityNumbers(sections, { avg10: 9.6, count: 2 })
    expect(synced.overview).not.toMatch(/\d+\.\d+\/10/)
    expect(synced.overview).toMatch(/still gathering/i)
    expect(synced.communityTake).toContain("Only 2 community ratings have landed so far")
  })
})
