/**
 * Performance Scorecard SVG — quiet editorial cinema card.
 * Rasterized to PNG by svgToPng; never served as the public share image.
 */

import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
  type CommunityStatField,
} from "@/lib/ratings/community-stats"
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
import type { DebateHook } from "@/lib/share/debateHook"

export type ScorecardCriterion = {
  field: CommunityStatField
  label: string
  score10: number | null
}

export type ScorecardModel = {
  actorName: string
  roleName: string | null
  movieTitle: string
  movieYear: number | null
  portraitDataUrl: string | null
  mode: "personal" | "community" | "unrated"
  overall10: number | null
  criteria: ScorecardCriterion[]
  communityOverall10: number | null
  communityCount: number
  debate: DebateHook | null
}

function criterionRows(
  scores: Partial<Record<CommunityStatField, number | null | undefined>>,
): ScorecardCriterion[] {
  return COMMUNITY_STAT_FIELDS.map((field) => {
    const raw = scores[field]
    const score10 =
      typeof raw === "number" && Number.isFinite(raw) ? Number(raw.toFixed(1)) : null
    return { field, label: COMMUNITY_CRITERION_LABELS[field], score10 }
  })
}

export function criteriaFromHundreds(
  scores: Partial<Record<CommunityStatField, number | null | undefined>>,
): ScorecardCriterion[] {
  const scaled: Partial<Record<CommunityStatField, number | null>> = {}
  for (const field of COMMUNITY_STAT_FIELDS) {
    const raw = scores[field]
    scaled[field] =
      typeof raw === "number" && Number.isFinite(raw) ? Number((raw / 10).toFixed(1)) : null
  }
  return criterionRows(scaled)
}

export function criteriaFromTens(
  scores: Partial<Record<CommunityStatField, number | null | undefined>>,
): ScorecardCriterion[] {
  return criterionRows(scores)
}

function filmLine(model: ScorecardModel): string {
  const year = model.movieYear ? ` (${model.movieYear})` : ""
  return `${model.movieTitle}${year}`
}

function portraitBlock(opts: {
  x: number
  y: number
  w: number
  h: number
  name: string
  dataUrl: string | null
  clipId: string
}): string {
  const { x, y, w, h, name, dataUrl, clipId } = opts
  const initials = escapeXml(initialsFromName(name))
  const image = dataUrl
    ? `<image href="${escapeXml(dataUrl)}" xlink:href="${escapeXml(dataUrl)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#141414"/>
  <text x="${x + w / 2}" y="${y + h / 2 + 16}" font-family="${CARD_FONT_SERIF}" font-size="${Math.round(w * 0.26)}" font-weight="700" fill="${CARD_GOLD}" text-anchor="middle">${initials}</text>`
  return `<defs>
    <clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/></clipPath>
  </defs>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#141414"/>
  ${image}`
}

function barRow(opts: {
  x: number
  y: number
  width: number
  label: string
  score10: number | null
  compact?: boolean
}): string {
  const { x, y, width, label, score10, compact } = opts
  const labelSize = compact ? 15 : 18
  const scoreSize = compact ? 16 : 18
  const barY = y + (compact ? 10 : 12)
  const barH = compact ? 4 : 5
  const trackW = width - (compact ? 52 : 58)
  const fillW =
    score10 == null ? 0 : Math.max(0, Math.min(trackW, (Math.max(0, Math.min(10, score10)) / 10) * trackW))
  const scoreLabel = score10 == null ? "—" : score10.toFixed(1)
  return `<text x="${x}" y="${y}" font-family="${CARD_FONT_SANS}" font-size="${labelSize}" font-weight="600" fill="rgba(255,255,255,0.72)">${escapeXml(label)}</text>
  <text x="${x + width}" y="${y}" font-family="${CARD_FONT_SANS}" font-size="${scoreSize}" font-weight="700" fill="${CARD_GOLD_LIGHT}" text-anchor="end">${scoreLabel}</text>
  <rect x="${x}" y="${barY}" width="${trackW}" height="${barH}" rx="${barH / 2}" fill="rgba(255,255,255,0.08)"/>
  <rect x="${x}" y="${barY}" width="${fillW.toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="${CARD_GOLD}"/>`
}

function canvas(width: number, height: number, inner: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <radialGradient id="spot" cx="72%" cy="8%" r="58%">
      <stop offset="0%" stop-color="#FFD700" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="#FFD700" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="#0B0B0C"/>
  <rect width="100%" height="100%" fill="url(#spot)"/>
  ${inner}
</svg>`
}

function header(width: number): string {
  return `<text x="48" y="46" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="700" letter-spacing="2.8" fill="rgba(255,215,0,0.82)">ACTORRATING</text>
  <text x="${width - 48}" y="46" font-family="${CARD_FONT_SANS}" font-size="13" font-weight="600" fill="rgba(255,255,255,0.38)" text-anchor="end">actorrating.com</text>`
}

function hairline(x: number, y: number, width: number): string {
  return `<rect x="${x}" y="${y}" width="${width}" height="1" fill="rgba(255,255,255,0.08)"/>`
}

function footer(width: number, y: number): string {
  return `<text x="${width / 2}" y="${y}" font-family="${CARD_FONT_SANS}" font-size="14" font-weight="600" fill="rgba(255,255,255,0.34)" text-anchor="middle">actorrating.com</text>`
}

function unratedPrompt(x: number, y: number, anchor: "start" | "middle" = "start"): string {
  return `<text x="${x}" y="${y}" font-family="${CARD_FONT_SERIF}" font-size="28" fill="rgba(255,255,255,0.82)" text-anchor="${anchor}">Be among the first to rate</text>`
}

function verdictLine(model: ScorecardModel): string | null {
  if (model.debate) return model.debate.verdict
  if (model.mode === "community") {
    const count = model.communityCount
    return count > 0 ? `COMMUNITY VERDICT  ·  ${count} RATINGS` : "COMMUNITY VERDICT"
  }
  if (model.mode === "personal") return "MY SCORE"
  return null
}

export function buildScorecardSvg(model: ScorecardModel, size: ShareCardSize = "og"): string {
  const { width, height } = shareCardDimensions(size)
  if (size === "og") return buildLandscape(model, width, height)
  return buildPortrait(model, width, height, size === "story")
}

function buildLandscape(model: ScorecardModel, width: number, height: number): string {
  const role = model.roleName ? `as ${model.roleName}` : "Performance"
  const bars = model.criteria
    .map((row, i) =>
      barRow({
        x: 392,
        y: 292 + i * 52,
        width: 740,
        label: row.label,
        score10: row.score10,
        compact: true,
      }),
    )
    .join("\n  ")
  const score = model.overall10 == null ? "—" : model.overall10.toFixed(1)
  const verdict = verdictLine(model)

  const inner = `${header(width)}
  ${portraitBlock({ x: 48, y: 78, w: 292, h: 470, name: model.actorName, dataUrl: model.portraitDataUrl, clipId: "pOg" })}
  <text x="392" y="112" font-family="${CARD_FONT_SERIF}" font-size="36" font-weight="700" fill="#FFFFFF">${escapeXml(truncate(model.actorName, 22))}</text>
  <text x="392" y="146" font-family="${CARD_FONT_SANS}" font-size="18" fill="rgba(255,215,0,0.78)">${escapeXml(truncate(role, 28))}</text>
  <text x="392" y="172" font-family="${CARD_FONT_SANS}" font-size="16" fill="rgba(255,255,255,0.48)">${escapeXml(truncate(filmLine(model), 28))}</text>
  ${
    model.mode === "unrated"
      ? unratedPrompt(392, 220)
      : `<text x="1148" y="168" font-family="${CARD_FONT_SANS}" font-size="108" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="end">${escapeXml(score)}</text>
  ${verdict ? `<text x="1148" y="206" font-family="${CARD_FONT_SANS}" font-size="16" font-weight="800" letter-spacing="1.4" fill="${CARD_GOLD}" text-anchor="end">${escapeXml(verdict)}</text>` : ""}
  ${hairline(392, 236, 756)}
  ${bars}`
  }
  ${footer(width, 604)}`
  return canvas(width, height, inner)
}

function buildPortrait(
  model: ScorecardModel,
  width: number,
  height: number,
  story: boolean,
): string {
  const role = model.roleName ? `as ${model.roleName}` : "Performance"
  const photoW = story ? 340 : 268
  const photoH = Math.round(photoW * 1.28)
  const photoX = (width - photoW) / 2
  const photoY = story ? 88 : 68
  const nameY = photoY + photoH + (story ? 64 : 48)
  const metaY = nameY + (story ? 40 : 34)
  const scoreSize = story ? 188 : 156
  const scoreY = metaY + (story ? 220 : 176)
  const verdictY = scoreY + (story ? 52 : 44)
  const ruleY = verdictY + (story ? 36 : 28)
  const barsStart = ruleY + (story ? 52 : 42)
  const barGap = story ? 92 : 72
  const bars = model.criteria
    .map((row, i) =>
      barRow({
        x: 88,
        y: barsStart + i * barGap,
        width: width - 176,
        label: row.label,
        score10: row.score10,
      }),
    )
    .join("\n  ")
  const score = model.overall10 == null ? "—" : model.overall10.toFixed(1)
  const verdict = verdictLine(model)

  const inner = `${header(width)}
  ${portraitBlock({ x: photoX, y: photoY, w: photoW, h: photoH, name: model.actorName, dataUrl: model.portraitDataUrl, clipId: "pPort" })}
  <text x="${width / 2}" y="${nameY}" font-family="${CARD_FONT_SERIF}" font-size="${story ? 48 : 40}" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escapeXml(truncate(model.actorName, 26))}</text>
  <text x="${width / 2}" y="${metaY}" font-family="${CARD_FONT_SANS}" font-size="${story ? 22 : 20}" fill="rgba(255,215,0,0.78)" text-anchor="middle">${escapeXml(truncate(role, 36))}</text>
  <text x="${width / 2}" y="${metaY + (story ? 32 : 28)}" font-family="${CARD_FONT_SANS}" font-size="${story ? 20 : 18}" fill="rgba(255,255,255,0.48)" text-anchor="middle">${escapeXml(truncate(filmLine(model), 40))}</text>
  ${
    model.mode === "unrated"
      ? unratedPrompt(width / 2, scoreY - 20, "middle")
      : `<text x="${width / 2}" y="${scoreY}" font-family="${CARD_FONT_SANS}" font-size="${scoreSize}" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="middle">${escapeXml(score)}</text>
  ${verdict ? `<text x="${width / 2}" y="${verdictY}" font-family="${CARD_FONT_SANS}" font-size="${story ? 26 : 22}" font-weight="800" letter-spacing="1.6" fill="${CARD_GOLD}" text-anchor="middle">${escapeXml(verdict)}</text>` : ""}
  ${hairline(88, ruleY, width - 176)}
  ${bars}`
  }
  ${footer(width, height - 40)}`
  return canvas(width, height, inner)
}

export function buildFallbackScorecardSvg(size: ShareCardSize = "og"): string {
  return buildScorecardSvg(
    {
      actorName: "ActorRating",
      roleName: null,
      movieTitle: "Rate acting performances",
      movieYear: null,
      portraitDataUrl: null,
      mode: "unrated",
      overall10: null,
      criteria: criteriaFromTens({}),
      communityOverall10: null,
      communityCount: 0,
      debate: null,
    },
    size,
  )
}
