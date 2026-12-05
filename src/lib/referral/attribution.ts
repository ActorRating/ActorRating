/**
 * Pure attribution rules for personal invites.
 * Invites store only inviterId → inviteeId + timestamp (no contact/email data).
 */

export type InviteAttributionInput = {
  /** Invitee user id (new account). */
  inviteeId: string
  /** Inviter looked up from the `ref` cookie code; null if code unknown. */
  inviterId: string | null
  /** Whether this invitee already has an Invite row. */
  alreadyAttributed: boolean
}

export type InviteAttributionDecision =
  | { action: "insert"; inviterId: string; inviteeId: string }
  | { action: "skip"; reason: "missing_inviter" | "self_invite" | "already_attributed" }

/**
 * Decide whether to insert an Invite row on signup.
 * - No self-invite
 * - One inviter per user (skip if already attributed)
 * - Inviter must exist
 */
export function decideInviteAttribution(
  input: InviteAttributionInput,
): InviteAttributionDecision {
  if (!input.inviterId) {
    return { action: "skip", reason: "missing_inviter" }
  }
  if (input.inviterId === input.inviteeId) {
    return { action: "skip", reason: "self_invite" }
  }
  if (input.alreadyAttributed) {
    return { action: "skip", reason: "already_attributed" }
  }
  return {
    action: "insert",
    inviterId: input.inviterId,
    inviteeId: input.inviteeId,
  }
}

/**
 * Whether an invite should count toward "N people joined with your link".
 * Counts only after the invitee has made at least one signed-in rating.
 */
export function inviteCountsTowardTotal(inviteeSignedInRatingCount: number): boolean {
  return inviteeSignedInRatingCount >= 1
}

/** Count how many of the invitee's peers count (for tests / pure helpers). */
export function countCountedInvites(
  inviteeRatingCounts: number[],
): number {
  return inviteeRatingCounts.filter(inviteCountsTowardTotal).length
}
