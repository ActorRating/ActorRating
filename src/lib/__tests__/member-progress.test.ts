import { getLevelProgress } from "../badges";
import { ratingOutOfTen } from "../rating-display";
describe("Member ratings", () => {
  it.each([
    [0, undefined, "viewer", 1],
    [1, "viewer", "critic", 9],
    [9, "viewer", "critic", 1],
    [10, "critic", "senior-critic", 40],
    [50, "senior-critic", "elite-critic", 150],
    [200, "elite-critic", undefined, 0],
  ] as const)(
    "shows the right milestones for %i ratings",
    (count, earned, next, remaining) => {
      const state = getLevelProgress(count);
      expect(state.currentBadge?.id).toBe(earned);
      expect(state.nextBadge?.id).toBe(next);
      expect(state.ratingsNeeded).toBe(remaining);
    },
  );
  it("scales saved scores and handles legacy criteria", () => {
    const rating = {
      emotionalRangeDepth: 80,
      characterBelievability: 90,
      technicalSkill: 80,
      screenPresence: 70,
      chemistryInteraction: 80,
    };
    expect(ratingOutOfTen({ ...rating, weightedScore: 91 })).toBe(9.1);
    expect(ratingOutOfTen({ ...rating, weightedScore: 0 })).toBe(0);
    expect(ratingOutOfTen({ ...rating, weightedScore: null })).toBe(8);
  });
});
