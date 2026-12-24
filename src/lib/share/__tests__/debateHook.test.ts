import { buildDebateHook, canShowCommunityScore } from "@/lib/share/debateHook"

describe("buildDebateHook", () => {
  it("returns null when community sample is under the public threshold", () => {
    expect(buildDebateHook(8.7, 7.5, 2)).toBeNull()
  })

  it("returns null when community score is missing", () => {
    expect(buildDebateHook(8.7, null, 12)).toBeNull()
  })

  it("labels a higher personal score against the community", () => {
    expect(buildDebateHook(8.7, 7.5, 3)).toEqual({
      delta10: 1.2,
      pill: "+1.2 vs Community",
      phrase: "Higher than Community",
      verdict: "+1.2 ABOVE COMMUNITY",
      direction: "higher",
    })
  })

  it("labels a lower personal score against the community", () => {
    expect(buildDebateHook(6.1, 7.5, 8)).toMatchObject({
      pill: "-1.4 vs Community",
      phrase: "Lower than Community",
      verdict: "-1.4 BELOW COMMUNITY",
      direction: "lower",
    })
  })
})

describe("canShowCommunityScore", () => {
  it("requires 3 signed-in ratings and a real average", () => {
    expect(canShowCommunityScore(8.1, 2)).toBe(false)
    expect(canShowCommunityScore(null, 5)).toBe(false)
    expect(canShowCommunityScore(8.1, 3)).toBe(true)
  })
})
