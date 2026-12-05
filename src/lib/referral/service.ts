import "server-only"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import {
  generatePersonalInviteCode,
  isValidPersonalInviteCode,
  normalizePersonalInviteCode,
} from "@/lib/referral/code"
import { decideInviteAttribution } from "@/lib/referral/attribution"

/** Ensure the user has a personal invite code; generate on first view. */
export async function ensureUserInviteCode(userId: string): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { inviteCode: true },
  })
  if (existing?.inviteCode) return existing.inviteCode

  for (let attempt = 0; attempt < 12; attempt++) {
    const code = generatePersonalInviteCode()
    try {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { inviteCode: code },
        select: { inviteCode: true },
      })
      if (updated.inviteCode) return updated.inviteCode
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        // Unique race on inviteCode — try another.
        continue
      }
      throw error
    }
  }
  throw new Error("Failed to generate unique personal invite code")
}

/** Count invites that have at least one signed-in rating from the invitee. */
export async function countQualifiedInvites(inviterId: string): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*)::bigint AS count
    FROM "Invite" i
    WHERE i."inviterId" = ${inviterId}
      AND EXISTS (
        SELECT 1 FROM "Rating" r
        WHERE r."userId" = i."inviteeId"
        LIMIT 1
      )
  `
  return Number(rows[0]?.count ?? 0)
}

export async function findInviterIdByCode(
  rawCode: string | null | undefined,
): Promise<string | null> {
  const code = normalizePersonalInviteCode(rawCode)
  if (!isValidPersonalInviteCode(code)) return null
  const user = await prisma.user.findUnique({
    where: { inviteCode: code },
    select: { id: true },
  })
  return user?.id ?? null
}

/**
 * Attribute a personal invite on successful signup from the `ref` cookie.
 * Idempotent: one inviter per invitee; never self-invite.
 */
export async function attributePersonalInvite(params: {
  inviteeId: string
  refCode: string | null
}): Promise<{ attributed: boolean }> {
  const inviterId = await findInviterIdByCode(params.refCode)
  const existing = await prisma.invite.findUnique({
    where: { inviteeId: params.inviteeId },
    select: { id: true },
  })
  const decision = decideInviteAttribution({
    inviteeId: params.inviteeId,
    inviterId,
    alreadyAttributed: Boolean(existing),
  })
  if (decision.action !== "insert") {
    return { attributed: false }
  }
  try {
    await prisma.invite.create({
      data: {
        inviterId: decision.inviterId,
        inviteeId: decision.inviteeId,
      },
    })
    return { attributed: true }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { attributed: false }
    }
    throw error
  }
}

export function personalInviteUrl(code: string, baseUrl?: string): string {
  const base = (baseUrl || process.env.NEXT_PUBLIC_BASE_URL || "https://actorrating.com").replace(
    /\/$/,
    "",
  )
  return `${base}/i/${normalizePersonalInviteCode(code)}`
}
