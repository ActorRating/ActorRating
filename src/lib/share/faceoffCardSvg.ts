/**
 * 1v1 Face-Off verdict SVG. Rasterized to PNG for social sharing.
 */

import {
  CARD_FONT_SANS,
  CARD_FONT_SERIF,
  CARD_GOLD,
  CARD_GOLD_LIGHT,
  escapeXml,
  fitWrappedLabel,
  initialsFromName,
  truncate,
} from "@/lib/share/cardXml"
import { shareCardDimensions, type ShareCardSize } from "@/lib/share/cardSize"

export type FaceOffCardSide = {
  name: string
  roleName: string | null
  filmTitle: string | null
  year: number | null
  subtitle?: string | null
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

const GENERIC_FACEOFF = /^face[\s-]?off$/i

function cleanText(value: string | null | undefined): string {
  return (value ?? "").trim()
}

function isGenericPlaceholder(value: string): boolean {
  const normalized = value.trim()
  return !normalized || GENERIC_FACEOFF.test(normalized) || /^actor$/i.test(normalized)
}

function normalizeLine(value: string): string {
  return value
    .toLowerCase()
    .replace(/^as\s+/, "")
    .replace(/\s*\(\d{4}\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
}

function filmLine(side: FaceOffCardSide): string {
  const title = cleanText(side.filmTitle)
  if (!title || isGenericPlaceholder(title)) return ""
  return side.year ? `${title} (${side.year})` : title
}

function roleLine(side: FaceOffCardSide): string {
  const role = cleanText(side.roleName)
  if (!role || isGenericPlaceholder(role)) return ""
  return `as ${role}`
}

function subtitleLine(side: FaceOffCardSide): string {
  const subtitle = cleanText(side.subtitle)
  if (!subtitle || isGenericPlaceholder(subtitle)) return ""
  return subtitle
}

/** Role / film lines under an actor name. Never repeats a generic Face-Off placeholder. */
export function faceOffSideLines(side: FaceOffCardSide): { primary: string; secondary: string } {
  const role = roleLine(side)
  const film = filmLine(side)
  const subtitle = subtitleLine(side)

  let primary = role
  let secondary = film

  if (!primary && !secondary) {
    primary = subtitle
  } else if (!primary && film) {
    primary = film
    secondary = ""
  } else if (primary && !secondary && subtitle && normalizeLine(subtitle) !== normalizeLine(primary)) {
    secondary = subtitle
  }

  if (primary && secondary && normalizeLine(primary) === normalizeLine(secondary)) {
    secondary = ""
  }
  if (isGenericPlaceholder(primary)) primary = ""
  if (isGenericPlaceholder(secondary)) secondary = ""
  return { primary, secondary }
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

function wrappedText(opts: {
  x: number
  y: number
  lines: string[]
  fontSize: number
  fontFamily: string
  fontWeight?: string
  fill: string
  lineHeight: number
}): string {
  return opts.lines
    .map((line, index) => {
      const weight = opts.fontWeight ? ` font-weight="${opts.fontWeight}"` : ""
      return `<text x="${opts.x}" y="${opts.y + index * opts.lineHeight}" font-family="${opts.fontFamily}" font-size="${opts.fontSize}"${weight} fill="${opts.fill}" text-anchor="middle">${escapeXml(line)}</text>`
    })
    .join("\n  ")
}

function fittedName(name: string, maxWidth: number, baseSize: number, minSize: number) {
  return fitWrappedLabel(name, { maxWidth, baseSize, minSize, maxLines: 2 })
}

function captionLines(text: string, maxWidth: number, fontSize: number): string[] {
  if (!text) return []
  return fitWrappedLabel(text, { maxWidth, baseSize: fontSize, minSize: Math.max(11, fontSize - 2), maxLines: 2 }).lines
}

export function buildFaceOffCardSvg(model: FaceOffCardModel, size: ShareCardSize = "og"): string {
  const { width, height } = shareCardDimensions(size === "square" || size === "feed" ? "portrait" : size)
  if (size === "og") return landscape(model, 1200, 630)
  return portraitLayout(model, width, height, size === "story")
}

function landscape(model: FaceOffCardModel, width: number, height: number): string {
  const verdict = verdictHeadline(model)
  const photoY = 68
  const photoH = 292
  const nameWidth = 268
  const leftName = fittedName(model.left.name, nameWidth, 24, 18)
  const rightName = fittedName(model.right.name, nameWidth, 24, 18)
  const nameLines = Math.max(leftName.lines.length, rightName.lines.length, 1)
  const nameLineHeight = Math.round(Math.max(leftName.fontSize, rightName.fontSize) * 1.12)
  const nameY = photoY + photoH + 32
  const captionY = nameY + nameLines * nameLineHeight + 4
  const leftLines = faceOffSideLines(model.left)
  const rightLines = faceOffSideLines(model.right)
  const leftPrimary = captionLines(leftLines.primary, nameWidth, 14)
  const rightPrimary = captionLines(rightLines.primary, nameWidth, 14)
  const leftSecondary = captionLines(leftLines.secondary, nameWidth, 13)
  const rightSecondary = captionLines(rightLines.secondary, nameWidth, 13)
  const primaryCount = Math.max(leftPrimary.length, rightPrimary.length)
  const secondaryY = captionY + Math.max(primaryCount, 0) * 16
  const secondaryCount = Math.max(leftSecondary.length, rightSecondary.length)
  const captionBottom = secondaryCount > 0 ? secondaryY + (secondaryCount - 1) * 15 : primaryCount > 0 ? captionY + (primaryCount - 1) * 16 : nameY + (nameLines - 1) * nameLineHeight
  const verdictY = captionBottom + 32
  const splitY = verdictY + 22
  const split =
    model.leftPct != null && model.rightPct != null
      ? splitBar({ x: 280, y: splitY, width: 640, leftPct: model.leftPct, rightPct: model.rightPct, size: "md" })
      : `<text x="${width / 2}" y="${Math.min(height - 28, splitY + 18)}" font-family="${CARD_FONT_SANS}" font-size="16" fill="rgba(255,255,255,0.4)" text-anchor="middle">actorrating.com/faceoff</text>`

  return canvas(
    width,
    height,
    `<text x="48" y="46" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="700" letter-spacing="2.8" fill="rgba(255,215,0,0.82)">ACTORRATING</text>
  <text x="${width - 48}" y="46" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="600" fill="rgba(255,255,255,0.38)" text-anchor="end">actorrating.com/faceoff</text>
  ${portraitBlock({ x: 72, y: photoY, w: 248, h: photoH, side: model.left, clipId: "fl" })}
  ${portraitBlock({ x: 880, y: photoY, w: 248, h: photoH, side: model.right, clipId: "fr" })}
  <text x="${width / 2}" y="${photoY + photoH / 2 + 8}" font-family="${CARD_FONT_SANS}" font-size="22" font-weight="800" letter-spacing="3" fill="rgba(255,215,0,0.7)" text-anchor="middle">VS</text>
  ${wrappedText({ x: 196, y: nameY, lines: leftName.lines, fontSize: leftName.fontSize, fontFamily: CARD_FONT_SERIF, fontWeight: "700", fill: model.left.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)", lineHeight: nameLineHeight })}
  ${wrappedText({ x: 1004, y: nameY, lines: rightName.lines, fontSize: rightName.fontSize, fontFamily: CARD_FONT_SERIF, fontWeight: "700", fill: model.right.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)", lineHeight: nameLineHeight })}
  ${leftPrimary.length ? wrappedText({ x: 196, y: captionY, lines: leftPrimary, fontSize: 14, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.42)", lineHeight: 16 }) : ""}
  ${rightPrimary.length ? wrappedText({ x: 1004, y: captionY, lines: rightPrimary, fontSize: 14, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.42)", lineHeight: 16 }) : ""}
  ${leftSecondary.length ? wrappedText({ x: 196, y: secondaryY, lines: leftSecondary, fontSize: 13, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.32)", lineHeight: 15 }) : ""}
  ${rightSecondary.length ? wrappedText({ x: 1004, y: secondaryY, lines: rightSecondary, fontSize: 13, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.32)", lineHeight: 15 }) : ""}
  <text x="${width / 2}" y="${verdictY}" font-family="${CARD_FONT_SANS}" font-size="26" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="middle">${escapeXml(truncate(verdict, 42))}</text>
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
  const nameWidth = photoW + 36
  const baseNameSize = story ? 30 : 28
  const leftName = fittedName(model.left.name, nameWidth, baseNameSize, 20)
  const rightName = fittedName(model.right.name, nameWidth, baseNameSize, 20)
  const nameLines = Math.max(leftName.lines.length, rightName.lines.length, 1)
  const nameSize = Math.min(leftName.fontSize, rightName.fontSize)
  const nameLineHeight = Math.round(nameSize * 1.14)
  const nameY = top + photoH + 48
  const captionY = nameY + nameLines * nameLineHeight + 8
  const leftLines = faceOffSideLines(model.left)
  const rightLines = faceOffSideLines(model.right)
  const leftPrimary = captionLines(leftLines.primary, nameWidth, 15)
  const rightPrimary = captionLines(rightLines.primary, nameWidth, 15)
  const leftSecondary = captionLines(leftLines.secondary, nameWidth, 14)
  const rightSecondary = captionLines(rightLines.secondary, nameWidth, 14)
  const primaryCount = Math.max(leftPrimary.length, rightPrimary.length)
  const secondaryY = captionY + primaryCount * 20
  const secondaryCount = Math.max(leftSecondary.length, rightSecondary.length)
  const verdictY = secondaryY + secondaryCount * 18 + (story ? 88 : 76)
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
  const verdictFit = fitWrappedLabel(verdict, {
    maxWidth: width - 120,
    baseSize: story ? 48 : 42,
    minSize: story ? 32 : 28,
    maxLines: 2,
  })

  return canvas(
    width,
    height,
    `<text x="48" y="48" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="700" letter-spacing="2.8" fill="rgba(255,215,0,0.82)">ACTORRATING</text>
  <text x="${width - 48}" y="48" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="600" fill="rgba(255,255,255,0.38)" text-anchor="end">actorrating.com/faceoff</text>
  ${portraitBlock({ x: 64, y: top, w: photoW, h: photoH, side: model.left, clipId: "fpl" })}
  ${portraitBlock({ x: width - 64 - photoW, y: top, w: photoW, h: photoH, side: model.right, clipId: "fpr" })}
  <text x="${width / 2}" y="${top + photoH / 2 + 8}" font-family="${CARD_FONT_SANS}" font-size="20" font-weight="800" letter-spacing="3" fill="rgba(255,215,0,0.7)" text-anchor="middle">VS</text>
  ${wrappedText({ x: 64 + photoW / 2, y: nameY, lines: leftName.lines, fontSize: leftName.fontSize, fontFamily: CARD_FONT_SERIF, fontWeight: "700", fill: model.left.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)", lineHeight: nameLineHeight })}
  ${wrappedText({ x: width - 64 - photoW / 2, y: nameY, lines: rightName.lines, fontSize: rightName.fontSize, fontFamily: CARD_FONT_SERIF, fontWeight: "700", fill: model.right.picked ? "#FFFFFF" : "rgba(255,255,255,0.72)", lineHeight: nameLineHeight })}
  ${leftPrimary.length ? wrappedText({ x: 64 + photoW / 2, y: captionY, lines: leftPrimary, fontSize: 15, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.42)", lineHeight: 20 }) : ""}
  ${rightPrimary.length ? wrappedText({ x: width - 64 - photoW / 2, y: captionY, lines: rightPrimary, fontSize: 15, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.42)", lineHeight: 20 }) : ""}
  ${leftSecondary.length ? wrappedText({ x: 64 + photoW / 2, y: secondaryY, lines: leftSecondary, fontSize: 14, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.32)", lineHeight: 18 }) : ""}
  ${rightSecondary.length ? wrappedText({ x: width - 64 - photoW / 2, y: secondaryY, lines: rightSecondary, fontSize: 14, fontFamily: CARD_FONT_SANS, fill: "rgba(255,255,255,0.32)", lineHeight: 18 }) : ""}
  ${wrappedText({ x: width / 2, y: verdictY, lines: verdictFit.lines, fontSize: verdictFit.fontSize, fontFamily: CARD_FONT_SANS, fontWeight: "800", fill: CARD_GOLD_LIGHT, lineHeight: Math.round(verdictFit.fontSize * 1.12) })}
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
        subtitle: null,
        portraitDataUrl: null,
        picked: false,
      },
      right: {
        name: "Performance B",
        roleName: null,
        filmTitle: null,
        year: null,
        subtitle: null,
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
