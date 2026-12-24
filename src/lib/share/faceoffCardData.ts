import "server-only"

import { prisma } from "@/lib/prisma"
import { canonicalPairKey } from "@/lib/faceoff/pair"
import { getShare } from "@/lib/faceoff/share"
import { toEmbeddedImageDataUrl } from "@/lib/share/allowedImage"
import type { FaceOffCardModel, FaceOffCardSide } from "@/lib/share/faceoffCardSvg"

const MIN_VOTES_FOR_SPLIT = 3

async function voteSplit(leftId: string, rightId: string): Promise<{
  leftPct: number | null
  rightPct: number | null
  voteCount: number
}> {
  const pairKey = canonicalPairKey(leftId, rightId)
  const votes = await prisma.faceOffVote.findMany({
    where: { pairKey },
    select: { winnerId: true },
  })
  const voteCount = votes.length
  if (voteCount < MIN_VOTES_FOR_SPLIT) {
    return { leftPct: null, rightPct: null, voteCount }
  }
  const leftWins = votes.filter((vote) => vote.winnerId === leftId).length
  const leftPct = Math.round((leftWins / voteCount) * 100)
  return { leftPct, rightPct: 100 - leftPct, voteCount }
}

async function sideFromPublic(entity: {
  name: string
  imageUrl: string | null
  filmTitle: string | null
  year: number | null
  character: string | null
}, picked: boolean): Promise<FaceOffCardSide> {
  return {
    name: entity.name,
    roleName: entity.character,
    filmTitle: entity.filmTitle,
    year: entity.year,
    portraitDataUrl: await toEmbeddedImageDataUrl(entity.imageUrl),
    picked,
  }
}

export async function loadFaceOffCardModel(opts: {
  shareId?: string | null
  leftId?: string | null
  rightId?: string | null
  pick?: "left" | "right" | null
}): Promise<FaceOffCardModel | null> {
  if (opts.shareId) {
    const share = await getShare(opts.shareId)
    if (!share) return null
    const split = await voteSplit(
      // getShare returns public entities; recover ids from the share row via public lookup.
      share.left.id,
      share.right.id,
    )
    return {
      left: await sideFromPublic(share.left, opts.pick === "left"),
      right: await sideFromPublic(share.right, opts.pick === "right"),
      userPick: opts.pick ?? null,
      leftPct: split.leftPct,
      rightPct: split.rightPct,
      voteCount: split.voteCount,
      mode: share.mode,
    }
  }

  const leftId = opts.leftId?.trim()
  const rightId = opts.rightId?.trim()
  if (!leftId || !rightId || leftId === rightId) return null

  const entities = await prisma.faceOffEntity.findMany({
    where: { id: { in: [leftId, rightId] } },
  })
  if (entities.length !== 2) return null
  const left = entities.find((row) => row.id === leftId)
  const right = entities.find((row) => row.id === rightId)
  if (!left || !right) return null

  const { readEntityMetadata } = await import("@/lib/faceoff/session")
  const { hydrateFaceOffImages } = await import("@/lib/faceoff/portraits")
  const leftPublic = readEntityMetadata(left)
  const rightPublic = readEntityMetadata(right)
  await hydrateFaceOffImages([leftPublic, rightPublic])
  const split = await voteSplit(left.id, right.id)
  return {
    left: await sideFromPublic(leftPublic, opts.pick === "left"),
    right: await sideFromPublic(rightPublic, opts.pick === "right"),
    userPick: opts.pick ?? null,
    leftPct: split.leftPct,
    rightPct: split.rightPct,
    voteCount: split.voteCount,
    mode: left.entityType === "ACTOR" ? "actor" : "performance",
  }
}
