import { MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE } from "@/lib/ratings/community-stats"

export type DebateHook = {
  delta10: number
  pill: string
  phrase: string
  verdict: string
  direction: "higher" | "lower" | "even"
}

/** Personal vs community debate copy. Never invents a community score. */
export function buildDebateHook(
  personal10: number | null | undefined,
  community10: number | null | undefined,
  communityCount: number,
): DebateHook | null {
  if (
    personal10 == null ||
    community10 == null ||
    !Number.isFinite(personal10) ||
    !Number.isFinite(community10) ||
    communityCount < MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE
  ) {
    return null
  }
  const delta10 = Number((personal10 - community10).toFixed(1))
  if (delta10 === 0) {
    return {
      delta10,
      pill: "Even with Community",
      phrase: "Matched the community",
      verdict: "EVEN WITH COMMUNITY",
      direction: "even",
    }
  }
  const signed = `${delta10 > 0 ? "+" : ""}${delta10.toFixed(1)} vs Community`
  if (delta10 > 0) {
    return {
      delta10,
      pill: signed,
      phrase: "Higher than Community",
      verdict: `${delta10 > 0 ? "+" : ""}${delta10.toFixed(1)} ABOVE COMMUNITY`,
      direction: "higher",
    }
  }
  return {
    delta10,
    pill: signed,
    phrase: "Lower than Community",
    verdict: `${delta10.toFixed(1)} BELOW COMMUNITY`,
    direction: "lower",
  }
}

export function canShowCommunityScore(
  community10: number | null | undefined,
  communityCount: number,
): boolean {
  return (
    communityCount >= MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE &&
    community10 != null &&
    Number.isFinite(community10) &&
    community10 > 0
  )
}
