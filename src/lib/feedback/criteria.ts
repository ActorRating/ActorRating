/**
 * Craft criteria for the feedback pre-sell — same live UI labels as /rate + methodology.
 */

import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
  type CommunityStatField,
} from "@/lib/ratings/community-stats"

export const FEEDBACK_CRITERIA = COMMUNITY_STAT_FIELDS.map((field) => ({
  field,
  label: COMMUNITY_CRITERION_LABELS[field],
})) as ReadonlyArray<{ field: CommunityStatField; label: string }>

export const FEEDBACK_CRITERION_LABELS = COMMUNITY_STAT_FIELDS.map(
  (field) => COMMUNITY_CRITERION_LABELS[field],
)

/** Example scores for the labeled sample breakdown on /feedback (not real reviews). */
export const FEEDBACK_EXAMPLE_SCORES: ReadonlyArray<{
  label: string
  score: number
}> = [
  { label: COMMUNITY_CRITERION_LABELS.emotionalRangeDepth, score: 7.4 },
  { label: COMMUNITY_CRITERION_LABELS.characterBelievability, score: 6.8 },
  { label: COMMUNITY_CRITERION_LABELS.technicalSkill, score: 7.1 },
  { label: COMMUNITY_CRITERION_LABELS.screenPresence, score: 8.0 },
  { label: COMMUNITY_CRITERION_LABELS.chemistryInteraction, score: 6.5 },
]

export const FEEDBACK_EXAMPLE_NOTES = `Clear beat work in the open — you land the shift without telegraphing it. Screen presence carries the silent beats; Character Depth softens when the dialogue turns explanatory. Next pass: keep the listening active through the last third, and let the voice stay grounded instead of climbing with the stakes.`
