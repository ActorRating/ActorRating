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
  const initials = escapeXml(initialsFromName(side.name))
  const image = side.portraitDataUrl
    ? `<image href="${escapeXml(side.portraitDataUrl)}" xlink:href="${escapeXml(side.portraitDataUrl)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#141414"/>
  <text x="${x + w / 2}" y="${y + h / 2 + 14}" font-family="${CARD_FONT_SERIF}" font-size="${Math.round(w * 0.24)}" font-weight="700" fill="${CARD_GOLD}" text-anchor="middle">${initials}</text>`
  const winnerMark = side.picked
    ? `<rect x="${x}" y="${y + h - 4}" width="${w}" height="4" fill="${CARD_GOLD}"/>`
    : ""
  return `<defs><clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/></clipPath></defs>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#141414"/>
  ${image}
  ${winnerMark}`
}

function splitBar(opts: {
  x: number
  y: number
  width: number
  leftPct: number
  rightPct: number
  size?: "lg" | "md"
}): string {
  const leftW = Math.max(0, Math.min(opts.width, (opts.leftPct / 100) * opts.width))
  const pctSize = opts.size === "lg" ? 56 : 36
  const barH = opts.size === "lg" ? 10 : 8
  return `<rect x="${opts.x}" y="${opts.y}" width="${opts.width}" height="${barH}" rx="${barH / 2}" fill="rgba(255,255,255,0.1)"/>
  <rect x="${opts.x}" y="${opts.y}" width="${leftW.toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="${CARD_GOLD}"/>
  <text x="${opts.x}" y="${opts.y + pctSize + 10}" font-family="${CARD_FONT_SANS}" font-size="${pctSize}" font-weight="800" fill="${CARD_GOLD_LIGHT}">${opts.leftPct}%</text>
  <text x="${opts.x + opts.width}" y="${opts.y + pctSize + 10}" font-family="${CARD_FONT_SANS}" font-size="${pctSize}" font-weight="800" fill="rgba(255,255,255,0.78)" text-anchor="end">${opts.rightPct}%</text>`
}

function verdictHeadline(model: FaceOffCardModel): string {
  if (model.userPick === "left") return `${model.left.name} wins`
  if (model.userPick === "right") return `${model.right.name} wins`
  if (model.leftPct != null && model.rightPct != null) {
    if (model.leftPct > model.rightPct) return `${model.left.name} leads`
    if (model.rightPct > model.leftPct) return `${model.right.name} leads`
    return "Dead heat"
  }
  return "Who wins?"
}

function canvas(width: number, height: number, inner: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <radialGradient id="spot" cx="50%" cy="0%" r="62%">
      <stop offset="0%" stop-color="#FFD700" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="#FFD700" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="#0B0B0C"/>
  <rect width="100%" height="100%" fill="url(#spot)"/>
  ${inner}
</svg>`
}

export function buildFaceOffCardSvg(model: FaceOffCardModel, size: ShareCardSize = "og"): string {
  const { width, height } = shareCardDimensions(size === "square" || size === "feed" ? "portrait" : size)
  if (size === "og") return landscape(model, 1200, 630)
  return portraitLayout(model, width, height, size === "story")
}

function landscape(model: FaceOffCardModel, width: number, height: number): string {
  const verdict = verdictHeadline(model)
  const split =
    model.leftPct != null && model.rightPct != null
      ? splitBar({ x: 280, y: 536, width: 640, leftPct: model.leftPct, rightPct: model.rightPct, size: "md" })
      : `<text x="${width / 2}" y="572" font-family="${CARD_FONT_SANS}" font-size="16" fill="rgba(255,255,255,0.4)" text-anchor="middle">actorrating.com/faceoff</text>`

  return canvas(
    width,
    height,
    `<text x="48" y="46" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="700" letter-spacing="2.8" fill="rgba(255,215,0,0.82)">ACTORRATING</text>
  <text x="${width - 48}" y="46" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="600" fill="rgba(255,255,255,0.38)" text-anchor="end">actorrating.com/faceoff</text>
  ${portraitBlock({ x: 72, y: 78, w: 248, h: 312, side: model.left, clipId: "fl" })}
  ${portraitBlock({ x: 880, y: 78, w: 248, h: 312, side: model.right, clipId: "fr" })}
  <text x="${width / 2}" y="248" font-family="${CARD_FONT_SANS}" font-size="22" font-weight="800" letter-spacing="3" fill="rgba(255,215,0,0.7)" text-anchor="middle">VS</text>
  <text x="196" y="424" font-family="${CARD_FONT_SERIF}" font-size="24" font-weight="700" fill="${model.left.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)"}" text-anchor="middle">${escapeXml(truncate(model.left.name, 20))}</text>
  <text x="1004" y="424" font-family="${CARD_FONT_SERIF}" font-size="24" font-weight="700" fill="${model.right.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)"}" text-anchor="middle">${escapeXml(truncate(model.right.name, 20))}</text>
  <text x="196" y="448" font-family="${CARD_FONT_SANS}" font-size="14" fill="rgba(255,255,255,0.42)" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).role || sideCaption(model.left), 28))}</text>
  <text x="1004" y="448" font-family="${CARD_FONT_SANS}" font-size="14" fill="rgba(255,255,255,0.42)" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).role || sideCaption(model.right), 28))}</text>
  <text x="196" y="468" font-family="${CARD_FONT_SANS}" font-size="13" fill="rgba(255,255,255,0.32)" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).film, 28))}</text>
  <text x="1004" y="468" font-family="${CARD_FONT_SANS}" font-size="13" fill="rgba(255,255,255,0.32)" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).film, 28))}</text>
  <text x="${width / 2}" y="494" font-family="${CARD_FONT_SANS}" font-size="26" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="middle">${escapeXml(truncate(verdict, 34))}</text>
  ${split}`,
  )
}

function portraitLayout(
  model: FaceOffCardModel,
  width: number,
  height: number,
  story: boolean,
): string {
  const photoW = story ? 400 : 372
  const photoH = story ? 520 : 468
  const top = story ? 96 : 78
  const verdict = verdictHeadline(model)
  const nameY = top + photoH + 46
  const roleY = nameY + 28
  const verdictY = roleY + (story ? 140 : 128)
  const splitY = verdictY + (story ? 112 : 100)
  const split =
    model.leftPct != null && model.rightPct != null
      ? splitBar({
          x: 88,
          y: splitY,
          width: width - 176,
          leftPct: model.leftPct,
          rightPct: model.rightPct,
          size: "lg",
        })
      : `<text x="${width / 2}" y="${splitY}" font-family="${CARD_FONT_SANS}" font-size="18" fill="rgba(255,255,255,0.4)" text-anchor="middle">actorrating.com/faceoff</text>`

  return canvas(
    width,
    height,
    `<text x="48" y="48" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="700" letter-spacing="2.8" fill="rgba(255,215,0,0.82)">ACTORRATING</text>
  <text x="${width - 48}" y="48" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="600" fill="rgba(255,255,255,0.38)" text-anchor="end">actorrating.com/faceoff</text>
  ${portraitBlock({ x: 64, y: top, w: photoW, h: photoH, side: model.left, clipId: "fpl" })}
  ${portraitBlock({ x: width - 64 - photoW, y: top, w: photoW, h: photoH, side: model.right, clipId: "fpr" })}
  <text x="${width / 2}" y="${top + photoH / 2 + 8}" font-family="${CARD_FONT_SANS}" font-size="20" font-weight="800" letter-spacing="3" fill="rgba(255,215,0,0.7)" text-anchor="middle">VS</text>
  <text x="${64 + photoW / 2}" y="${nameY}" font-family="${CARD_FONT_SERIF}" font-size="28" font-weight="700" fill="${model.left.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)"}" text-anchor="middle">${escapeXml(truncate(model.left.name, 18))}</text>
  <text x="${width - 64 - photoW / 2}" y="${nameY}" font-family="${CARD_FONT_SERIF}" font-size="28" font-weight="700" fill="${model.right.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)"}" text-anchor="middle">${escapeXml(truncate(model.right.name, 18))}</text>
  <text x="${64 + photoW / 2}" y="${roleY}" font-family="${CARD_FONT_SANS}" font-size="15" fill="rgba(255,255,255,0.42)" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).role || sideCaption(model.left), 26))}</text>
  <text x="${width - 64 - photoW / 2}" y="${roleY}" font-family="${CARD_FONT_SANS}" font-size="15" fill="rgba(255,255,255,0.42)" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).role || sideCaption(model.right), 26))}</text>
  <text x="${64 + photoW / 2}" y="${roleY + 22}" font-family="${CARD_FONT_SANS}" font-size="14" fill="rgba(255,255,255,0.32)" text-anchor="middle">${escapeXml(truncate(sideLines(model.left).film, 26))}</text>
  <text x="${width - 64 - photoW / 2}" y="${roleY + 22}" font-family="${CARD_FONT_SANS}" font-size="14" fill="rgba(255,255,255,0.32)" text-anchor="middle">${escapeXml(truncate(sideLines(model.right).film, 26))}</text>
  <text x="${width / 2}" y="${verdictY}" font-family="${CARD_FONT_SANS}" font-size="${story ? 48 : 42}" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="middle">${escapeXml(truncate(verdict, 28))}</text>
  ${split}
  <text x="${width / 2}" y="${height - 40}" font-family="${CARD_FONT_SANS}" font-size="14" font-weight="600" fill="rgba(255,255,255,0.34)" text-anchor="middle">actorrating.com/faceoff</text>`,
  )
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
