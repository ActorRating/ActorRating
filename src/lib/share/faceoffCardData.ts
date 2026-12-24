import "server-only"

import { prisma } from "@/lib/prisma"
import { canonicalPairKey } from "@/lib/faceoff/pair"
import { getShare } from "@/lib/faceoff/share"
import { toEmbeddedImageDataUrl } from "@/lib/share/allowedImage"
import type { FaceOffCardModel, FaceOffCardSide } from "@/lib/share/faceoffCardSvg"

const MIN_VOTES_FOR_SPLIT = 3

type CardSource = {
  id: string
  name: string
  imageUrl: string | null
  filmTitle: string | null
  year: number | null
  character: string | null
  subtitle: string | null
}

type EntityCreditRow = {
  id: string
  subtitle: string | null
  metadata: unknown
  actor: { knownFor: string | null } | null
  performance: {
    character: string | null
    movie: { title: string; year: number } | null
  } | null
}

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

function asYear(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return Math.round(value)
  if (typeof value === "string" && /^\d{4}$/.test(value.trim())) return Number(value.trim())
  return null
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function metadataRecord(metadata: unknown): Record<string, unknown> {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return {}
  return metadata as Record<string, unknown>
}

function parsePerformanceSubtitle(subtitle: string | null): { character: string | null; year: number | null } {
  const value = asText(subtitle)
  if (!value) return { character: null, year: null }
  const match = value.match(/^(.*?)(?:\s+[·•]\s+|\s+\()(\d{4})\)?$/)
  if (!match) return { character: value, year: null }
  const character = asText(match[1])
  return { character, year: asYear(match[2]) }
}

function knownForTitle(subtitle: string | null, actorKnownFor: string | null): string | null {
  const knownFor = asText(actorKnownFor)
  if (knownFor) return knownFor
  const value = asText(subtitle)
  if (!value) return null
  const match = value.match(/^known for\s+(.+)$/i)
  return match ? asText(match[1]) : null
}

async function loadCredits(ids: string[]): Promise<Map<string, EntityCreditRow>> {
  const rows = await prisma.faceOffEntity.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      subtitle: true,
      metadata: true,
      actor: { select: { knownFor: true } },
      performance: {
        select: {
          character: true,
          movie: { select: { title: true, year: true } },
        },
      },
    },
  })
  return new Map(rows.map((row) => [row.id, row]))
}

function resolveCardSource(entity: CardSource, credit: EntityCreditRow | undefined): CardSource {
  const meta = metadataRecord(credit?.metadata)
  const parsedSubtitle = parsePerformanceSubtitle(entity.subtitle ?? credit?.subtitle ?? null)
  const filmTitle =
    asText(entity.filmTitle) ??
    asText(meta.filmTitle) ??
    asText(credit?.performance?.movie?.title) ??
    knownForTitle(entity.subtitle ?? credit?.subtitle ?? null, credit?.actor?.knownFor ?? null)
  const year =
    asYear(entity.year) ??
    asYear(meta.year) ??
    asYear(credit?.performance?.movie?.year) ??
    parsedSubtitle.year
  const character =
    asText(entity.character) ??
    asText(meta.character) ??
    asText(credit?.performance?.character) ??
    (credit?.performance ? parsedSubtitle.character : null)
  return {
    ...entity,
    filmTitle,
    year,
    character,
    subtitle: asText(entity.subtitle) ?? asText(credit?.subtitle),
  }
}

async function sideFromPublic(entity: CardSource, picked: boolean, credit?: EntityCreditRow): Promise<FaceOffCardSide> {
  const resolved = resolveCardSource(entity, credit)
  return {
    name: resolved.name,
    roleName: resolved.character,
    filmTitle: resolved.filmTitle,
    year: resolved.year,
    subtitle: resolved.subtitle,
    portraitDataUrl: await toEmbeddedImageDataUrl(resolved.imageUrl),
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
    const credits = await loadCredits([share.left.id, share.right.id])
    const split = await voteSplit(
      // getShare returns public entities; recover ids from the share row via public lookup.
      share.left.id,
      share.right.id,
    )
    return {
      left: await sideFromPublic(share.left, opts.pick === "left", credits.get(share.left.id)),
      right: await sideFromPublic(share.right, opts.pick === "right", credits.get(share.right.id)),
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
  const credits = await loadCredits([left.id, right.id])
  const split = await voteSplit(left.id, right.id)
  return {
    left: await sideFromPublic(leftPublic, opts.pick === "left", credits.get(left.id)),
    right: await sideFromPublic(rightPublic, opts.pick === "right", credits.get(right.id)),
    userPick: opts.pick ?? null,
    leftPct: split.leftPct,
    rightPct: split.rightPct,
    voteCount: split.voteCount,
    mode: left.entityType === "ACTOR" ? "actor" : "performance",
  }
}
