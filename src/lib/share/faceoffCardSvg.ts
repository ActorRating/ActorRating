/**
 * 1v1 Face-Off verdict SVG. Rasterized to PNG for social sharing.
 */

import {
  CARD_FONT_SANS,
  CARD_FONT_SERIF,
  CARD_GOLD,
  CARD_GOLD_LIGHT,
  escapeXml,
  initialsFromName,
  truncate,
} from "@/lib/share/cardXml"
import { shareCardDimensions, type ShareCardSize } from "@/lib/share/cardSize"

export type FaceOffCardSide = {
  name: string
  roleName: string | null
  filmTitle: string | null
  year: number | null
  portraitDataUrl: string | null
  picked: boolean
}

export type FaceOffCardModel = {
  left: FaceOffCardSide
  right: FaceOffCardSide
  userPick: "left" | "right" | null
  leftPct: number | null
  rightPct: number | null
  voteCount: number
  mode: "actor" | "performance"
}

function sideCaption(side: FaceOffCardSide): string {
  if (side.filmTitle) {
    const year = side.year ? ` (${side.year})` : ""
    const role = side.roleName ? `as ${side.roleName} · ` : ""
    return `${role}${side.filmTitle}${year}`
  }
  return side.roleName ? side.roleName : "Face-Off"
}

function sideLines(side: FaceOffCardSide): { role: string; film: string } {
  const year = side.year ? ` (${side.year})` : ""
  return {
    role: side.roleName ? `as ${side.roleName}` : "",
    film: side.filmTitle ? `${side.filmTitle}${year}` : sideCaption(side),
  }
}

function portraitBlock(opts: {
  x: number
  y: number
  w: number
  h: number
  side: FaceOffCardSide
  clipId: string
}): string {
  const { x, y, w, h, side, clipId } = opts
  const stroke = side.picked ? CARD_GOLD : "rgba(255,255,255,0.18)"
  const initials = escapeXml(initialsFromName(side.name))
  const image = side.portraitDataUrl
    ? `<image href="${escapeXml(side.portraitDataUrl)}" xlink:href="${escapeXml(side.portraitDataUrl)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#16120a"/>
  <text x="${x + w / 2}" y="${y + h / 2 + 16}" font-family="${CARD_FONT_SERIF}" font-size="${Math.round(w * 0.26)}" font-weight="700" fill="${CARD_GOLD}" text-anchor="middle">${initials}</text>`
  return `<defs><clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18"/></clipPath></defs>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#111" stroke="${stroke}" stroke-width="${side.picked ? 4 : 2}"/>
  ${image}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="none" stroke="${stroke}" stroke-width="${side.picked ? 4 : 2}"/>`
}

function splitBar(opts: {
  x: number
  y: number
  width: number
  leftPct: number
  rightPct: number
}): string {
  const leftW = Math.max(0, Math.min(opts.width, (opts.leftPct / 100) * opts.width))
  return `<rect x="${opts.x}" y="${opts.y}" width="${opts.width}" height="14" rx="7" fill="rgba(255,255,255,0.08)"/>
  <rect x="${opts.x}" y="${opts.y}" width="${leftW.toFixed(1)}" height="14" rx="7" fill="${CARD_GOLD}"/>
  <text x="${opts.x}" y="${opts.y + 40}" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="700" fill="${CARD_GOLD}">${opts.leftPct}%</text>
  <text x="${opts.x + opts.width}" y="${opts.y + 40}" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="700" fill="rgba(255,255,255,0.7)" text-anchor="end">${opts.rightPct}%</text>`
}

export function buildFaceOffCardSvg(model: FaceOffCardModel, size: ShareCardSize = "og"): string {
  const { width, height } = shareCardDimensions(size === "square" || size === "feed" ? "portrait" : size)
  if (size === "og") return landscape(model, 1200, 630)
  return portraitLayout(model, width, height, size === "story")
}

function landscape(model: FaceOffCardModel, width: number, height: number): string {
  const verdict =
    model.userPick === "left"
      ? `${model.left.name} wins`
      : model.userPick === "right"
        ? `${model.right.name} wins`
        : "Who wins?"
  const split =
    model.leftPct != null && model.rightPct != null
      ? splitBar({ x: 220, y: 528, width: 760, leftPct: model.leftPct, rightPct: model.rightPct })
      : `<text x="${width / 2}" y="572" font-family="${CARD_FONT_SANS}" font-size="18" fill="rgba(255,255,255,0.5)" text-anchor="middle">Make your pick on ActorRating Face-Off</text>`

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="100%" height="100%" fill="#070707"/>
  <rect x="0" y="0" width="${width / 2}" height="${height}" fill="#0b0b0b"/>
  <rect x="${width / 2}" y="0" width="${width / 2}" height="${height}" fill="#090909"/>
  <text x="48" y="52" font-family="${CARD_FONT_SANS}" font-size="16" font-weight="800" letter-spacing="3" fill="${CARD_GOLD}">ACTORRATING FACE-OFF</text>
  <text x="${width - 48}" y="52" font-family="${CARD_FONT_SANS}" font-size="16" fill="rgba(255,255,255,0.5)" text-anchor="end">actorrating.com/faceoff</text>
  ${portraitBlock({ x: 70, y: 78, w: 240, h: 300, side: model.left, clipId: "fl" })}
  ${portraitBlock({ x: 890, y: 78, w: 240, h: 300, side: model.right, clipId: "fr" })}
  <circle cx="${width / 2}" cy="250" r="46" fill="#070707" stroke="${CARD_GOLD}" stroke-width="2"/>
  <text x="${width / 2}" y="258" font-family="${CARD_FONT_SANS}" font-size="22" font-weight="800" fill="${CARD_GOLD}" text-anchor="middle">VS</text>
  <text x="190" y="412" font-family="${CARD_FONT_SERIF}" font-size="26" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escapeXml(truncate(model.left.name, 22))}</text>
  <text x="1010" y="412" font-family="${CARD_FONT_SERIF}" font-size="26" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escapeXml(truncate(model.right.name, 22))}</text>
  <text x="190" y="436" font-family="${CARD_FONT_SANS}" font-size="15" fill="${CARD_GOLD}" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).role || sideCaption(model.left), 32))}</text>
  <text x="1010" y="436" font-family="${CARD_FONT_SANS}" font-size="15" fill="${CARD_GOLD}" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).role || sideCaption(model.right), 32))}</text>
  <text x="190" y="456" font-family="${CARD_FONT_SANS}" font-size="14" fill="rgba(255,255,255,0.55)" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).film, 32))}</text>
  <text x="1010" y="456" font-family="${CARD_FONT_SANS}" font-size="14" fill="rgba(255,255,255,0.55)" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).film, 32))}</text>
  <text x="${width / 2}" y="500" font-family="${CARD_FONT_SANS}" font-size="22" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="middle">${escapeXml(truncate(verdict, 36))}</text>
  ${split}
</svg>`
}

function portraitLayout(
  model: FaceOffCardModel,
  width: number,
  height: number,
  story: boolean,
): string {
  const photoW = story ? 420 : 390
  const photoH = story ? 560 : 500
  const top = story ? 140 : 100
  const verdict =
    model.userPick === "left"
      ? `Your pick: ${model.left.name}`
      : model.userPick === "right"
        ? `Your pick: ${model.right.name}`
        : "Who wins?"
  const splitY = height - (story ? 260 : 210)
  const split =
    model.leftPct != null && model.rightPct != null
      ? splitBar({ x: 88, y: splitY, width: width - 176, leftPct: model.leftPct, rightPct: model.rightPct })
      : `<text x="${width / 2}" y="${splitY + 20}" font-family="${CARD_FONT_SANS}" font-size="20" fill="rgba(255,255,255,0.5)" text-anchor="middle">Make your pick on ActorRating Face-Off</text>`

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="100%" height="100%" fill="#070707"/>
  <text x="56" y="64" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="800" letter-spacing="3" fill="${CARD_GOLD}">ACTORRATING FACE-OFF</text>
  ${portraitBlock({ x: 70, y: top, w: photoW, h: photoH, side: model.left, clipId: "fpl" })}
  ${portraitBlock({ x: width - 70 - photoW, y: top, w: photoW, h: photoH, side: model.right, clipId: "fpr" })}
  <circle cx="${width / 2}" cy="${top + photoH / 2}" r="42" fill="#070707" stroke="${CARD_GOLD}" stroke-width="2"/>
  <text x="${width / 2}" y="${top + photoH / 2 + 8}" font-family="${CARD_FONT_SANS}" font-size="20" font-weight="800" fill="${CARD_GOLD}" text-anchor="middle">VS</text>
  <text x="${70 + photoW / 2}" y="${top + photoH + 48}" font-family="${CARD_FONT_SERIF}" font-size="30" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escapeXml(truncate(model.left.name, 20))}</text>
  <text x="${width - 70 - photoW / 2}" y="${top + photoH + 48}" font-family="${CARD_FONT_SERIF}" font-size="30" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escapeXml(truncate(model.right.name, 20))}</text>
  <text x="${70 + photoW / 2}" y="${top + photoH + 80}" font-family="${CARD_FONT_SANS}" font-size="16" fill="${CARD_GOLD}" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).role || sideCaption(model.left), 28))}</text>
  <text x="${width - 70 - photoW / 2}" y="${top + photoH + 80}" font-family="${CARD_FONT_SANS}" font-size="16" fill="${CARD_GOLD}" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).role || sideCaption(model.right), 28))}</text>
  <text x="${70 + photoW / 2}" y="${top + photoH + 106}" font-family="${CARD_FONT_SANS}" font-size="16" fill="rgba(255,255,255,0.55)" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).film, 28))}</text>
  <text x="${width - 70 - photoW / 2}" y="${top + photoH + 106}" font-family="${CARD_FONT_SANS}" font-size="16" fill="rgba(255,255,255,0.55)" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).film, 28))}</text>
  <text x="${width / 2}" y="${top + photoH + 168}" font-family="${CARD_FONT_SANS}" font-size="28" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="middle">${escapeXml(truncate(verdict, 34))}</text>
  ${split}
  <text x="${width / 2}" y="${height - 48}" font-family="${CARD_FONT_SANS}" font-size="18" fill="rgba(255,255,255,0.5)" text-anchor="middle">actorrating.com/faceoff</text>
</svg>`
}

export function buildFallbackFaceOffSvg(size: ShareCardSize = "og"): string {
  return buildFaceOffCardSvg(
    {
      left: {
        name: "Performance A",
        roleName: null,
        filmTitle: null,
        year: null,
        portraitDataUrl: null,
        picked: false,
      },
      right: {
        name: "Performance B",
        roleName: null,
        filmTitle: null,
        year: null,
        portraitDataUrl: null,
        picked: false,
      },
      userPick: null,
      leftPct: null,
      rightPct: null,
      voteCount: 0,
      mode: "performance",
    },
    size,
  )
}
