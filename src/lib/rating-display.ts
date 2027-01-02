import type { CommunityRatingDims } from "./ratings/community-stats";

// Use the saved rating when available. Older rows only have the five criteria.
export function ratingOutOfTen(
  r: CommunityRatingDims & { weightedScore: number | null },
) {
  const criteria = [
    r.emotionalRangeDepth,
    r.characterBelievability,
    r.technicalSkill,
    r.screenPresence,
    r.chemistryInteraction,
  ].filter((x): x is number => x !== null);
  const score =
    r.weightedScore ??
    (criteria.length
      ? criteria.reduce((a, b) => a + b, 0) / criteria.length
      : 0);
  return score / 10;
}
