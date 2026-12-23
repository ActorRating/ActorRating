/**
 * Performance Scorecard SVG — dark editorial cinema card.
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
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#16120a"/>
  <text x="${x + w / 2}" y="${y + h / 2 + 18}" font-family="${CARD_FONT_SERIF}" font-size="${Math.round(w * 0.28)}" font-weight="700" fill="${CARD_GOLD}" text-anchor="middle">${initials}</text>`
  return `<defs>
    <clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18"/></clipPath>
  </defs>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#111111" stroke="${CARD_GOLD}" stroke-width="2"/>
  ${image}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="none" stroke="${CARD_GOLD}" stroke-width="2"/>`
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
  const labelSize = compact ? 16 : 20
  const scoreSize = compact ? 16 : 20
  const barY = y + (compact ? 22 : 28)
  const barH = compact ? 8 : 10
  const fillW =
    score10 == null ? 0 : Math.max(0, Math.min(width, (Math.max(0, Math.min(10, score10)) / 10) * width))
  const scoreLabel = score10 == null ? "—" : score10.toFixed(1)
  return `<text x="${x}" y="${y}" font-family="${CARD_FONT_SANS}" font-size="${labelSize}" font-weight="600" fill="rgba(255,255,255,0.78)">${escapeXml(label)}</text>
  <text x="${x + width}" y="${y}" font-family="${CARD_FONT_SANS}" font-size="${scoreSize}" font-weight="700" fill="${CARD_GOLD}" text-anchor="end">${scoreLabel}</text>
  <rect x="${x}" y="${barY}" width="${width}" height="${barH}" rx="${barH / 2}" fill="rgba(255,255,255,0.08)"/>
  <rect x="${x}" y="${barY}" width="${fillW.toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="${CARD_GOLD}"/>`
}

function scoreBadge(opts: {
  x: number
  y: number
  score10: number | null
  caption: string
  size?: "lg" | "md"
}): string {
  const { x, y, score10, caption, size = "lg" } = opts
  const value = score10 == null ? "—" : score10.toFixed(1)
  const valueSize = size === "lg" ? 92 : 72
  return `<text x="${x}" y="${y}" font-family="${CARD_FONT_SANS}" font-size="${valueSize}" font-weight="800" fill="${CARD_GOLD_LIGHT}">${escapeXml(value)}</text>
  <text x="${x + (score10 == null ? 70 : value.length > 3 ? 168 : 148)}" y="${y - 8}" font-family="${CARD_FONT_SANS}" font-size="${size === "lg" ? 28 : 22}" font-weight="600" fill="rgba(255,215,0,0.55)">/ 10</text>
  <text x="${x}" y="${y + 32}" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="700" letter-spacing="2" fill="rgba(255,255,255,0.55)">${escapeXml(caption.toUpperCase())}</text>`
}

function debatePill(opts: { x: number; y: number; debate: DebateHook }): string {
  const { x, y, debate } = opts
  const fill =
    debate.direction === "higher"
      ? "rgba(255,215,0,0.16)"
      : debate.direction === "lower"
        ? "rgba(255,255,255,0.08)"
        : "rgba(255,215,0,0.1)"
  const w = Math.max(220, debate.pill.length * 13 + 36)
  return `<rect x="${x}" y="${y}" width="${w}" height="40" rx="20" fill="${fill}" stroke="${CARD_GOLD}" stroke-width="1.5"/>
  <text x="${x + w / 2}" y="${y + 26}" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="700" fill="${CARD_GOLD}" text-anchor="middle">${escapeXml(debate.pill)}</text>
  <text x="${x + w + 16}" y="${y + 26}" font-family="${CARD_FONT_SANS}" font-size="16" fill="rgba(255,255,255,0.62)">${escapeXml(debate.phrase)}</text>`
}

function frame(width: number, height: number, inner: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <radialGradient id="spot" cx="78%" cy="18%" r="55%">
      <stop offset="0%" stop-color="#FFD700" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#FFD700" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="goldLine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FFD700" stop-opacity="0"/>
      <stop offset="50%" stop-color="#FFD700" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#FFD700" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="#070707"/>
  <rect width="100%" height="100%" fill="url(#spot)"/>
  <rect x="18" y="18" width="${width - 36}" height="${height - 36}" rx="22" fill="none" stroke="rgba(255,215,0,0.22)" stroke-width="1.5"/>
  ${inner}
</svg>`
}

function header(width: number, eyebrow: string): string {
  return `<text x="56" y="62" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="800" letter-spacing="3.5" fill="${CARD_GOLD}">ACTORRATING</text>
  <text x="${width - 56}" y="62" font-family="${CARD_FONT_SANS}" font-size="16" font-weight="700" letter-spacing="2.4" fill="rgba(255,255,255,0.5)" text-anchor="end">${escapeXml(eyebrow)}</text>`
}

function footer(width: number, y: number): string {
  return `<rect x="80" y="${y - 28}" width="${width - 160}" height="1.5" fill="url(#goldLine)"/>
  <text x="${width / 2}" y="${y}" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="600" fill="rgba(255,255,255,0.55)" text-anchor="middle">Rate this performance at actorrating.com</text>`
}

function unratedPrompt(x: number, y: number): string {
  return `<text x="${x}" y="${y}" font-family="${CARD_FONT_SERIF}" font-size="28" fill="rgba(255,255,255,0.78)">Be among the first to rate</text>
  <text x="${x}" y="${y + 32}" font-family="${CARD_FONT_SANS}" font-size="18" fill="rgba(255,255,255,0.5)">Community scores appear after enough signed-in ratings.</text>`
}

export function buildScorecardSvg(model: ScorecardModel, size: ShareCardSize = "og"): string {
  const { width, height } = shareCardDimensions(size)
  if (size === "og") return buildLandscape(model, width, height)
  return buildPortrait(model, width, height, size === "story")
}

function buildLandscape(model: ScorecardModel, width: number, height: number): string {
  const eyebrow =
    model.mode === "personal" ? "MY SCORECARD" : model.mode === "community" ? "COMMUNITY SCORECARD" : "PERFORMANCE"
  const role = model.roleName ? `as ${model.roleName}` : "Performance"
  const caption =
    model.mode === "personal" ? "My score" : model.mode === "community" ? "Community" : "Score"
  const landscapeBarsStart = model.debate ? 278 : 292
  const bars = model.criteria
    .map((row, i) =>
      barRow({
        x: 470,
        y: landscapeBarsStart + i * 50,
        width: 660,
        label: row.label,
        score10: row.score10,
        compact: true,
      }),
    )
    .join("\n  ")

  const debate =
    model.debate != null
      ? debatePill({ x: 470, y: 214, debate: model.debate })
      : model.mode === "unrated"
        ? unratedPrompt(470, 168)
        : model.communityOverall10 != null && model.mode === "personal"
          ? `<text x="470" y="236" font-family="${CARD_FONT_SANS}" font-size="18" fill="rgba(255,255,255,0.55)">Community ${model.communityOverall10.toFixed(1)} / 10</text>`
          : ""

  const inner = `${header(width, eyebrow)}
  ${portraitBlock({ x: 56, y: 92, w: 360, h: 430, name: model.actorName, dataUrl: model.portraitDataUrl, clipId: "pOg" })}
  <text x="470" y="128" font-family="${CARD_FONT_SERIF}" font-size="42" font-weight="700" fill="#FFFFFF">${escapeXml(truncate(model.actorName, 28))}</text>
  <text x="470" y="164" font-family="${CARD_FONT_SANS}" font-size="22" fill="${CARD_GOLD}">${escapeXml(truncate(role, 40))}</text>
  <text x="470" y="196" font-family="${CARD_FONT_SANS}" font-size="20" fill="rgba(255,255,255,0.62)">${escapeXml(truncate(filmLine(model), 42))}</text>
  ${model.mode === "unrated" ? "" : scoreBadge({ x: 860, y: 168, score10: model.overall10, caption, size: "md" })}
  ${debate}
  ${model.mode === "unrated" ? "" : bars}
  ${footer(width, 598)}`
  return frame(width, height, inner)
}

function buildPortrait(
  model: ScorecardModel,
  width: number,
  height: number,
  story: boolean,
): string {
  const eyebrow =
    model.mode === "personal" ? "MY SCORECARD" : model.mode === "community" ? "COMMUNITY SCORECARD" : "PERFORMANCE"
  const role = model.roleName ? `as ${model.roleName}` : "Performance"
  const caption =
    model.mode === "personal" ? "My score" : model.mode === "community" ? "Community score" : "Score"
  const photoW = story ? 400 : 300
  const photoH = Math.round(photoW * 1.28)
  const photoX = (width - photoW) / 2
  const photoY = story ? 112 : 86
  const nameY = photoY + photoH + (story ? 70 : 52)
  const filmY = nameY + (story ? 86 : 72)
  const scoreSize = story ? 100 : 84
  const scoreY = filmY + (story ? 128 : 108)
  const captionY = scoreY + 34
  const debateY = captionY + 28
  const barsStart = model.debate ? debateY + 72 : captionY + (story ? 70 : 56)
  const barGap = story ? 86 : 68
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

  const debate =
    model.debate != null
      ? debatePill({ x: 88, y: debateY, debate: model.debate })
      : ""

  const inner = `${header(width, eyebrow)}
  ${portraitBlock({ x: photoX, y: photoY, w: photoW, h: photoH, name: model.actorName, dataUrl: model.portraitDataUrl, clipId: "pPort" })}
  <text x="${width / 2}" y="${nameY}" font-family="${CARD_FONT_SERIF}" font-size="${story ? 56 : 46}" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escapeXml(truncate(model.actorName, 26))}</text>
  <text x="${width / 2}" y="${nameY + (story ? 44 : 36)}" font-family="${CARD_FONT_SANS}" font-size="24" fill="${CARD_GOLD}" text-anchor="middle">${escapeXml(truncate(role, 36))}</text>
  <text x="${width / 2}" y="${filmY}" font-family="${CARD_FONT_SANS}" font-size="22" fill="rgba(255,255,255,0.62)" text-anchor="middle">${escapeXml(truncate(filmLine(model), 40))}</text>
  ${
    model.mode === "unrated"
      ? unratedPrompt(88, scoreY)
      : `<text x="${width / 2}" y="${scoreY}" font-family="${CARD_FONT_SANS}" font-size="${scoreSize}" font-weight="800" fill="${CARD_GOLD_LIGHT}" text-anchor="middle">${model.overall10 == null ? "—" : model.overall10.toFixed(1)}<tspan font-size="32" fill="rgba(255,215,0,0.55)"> / 10</tspan></text>
  <text x="${width / 2}" y="${captionY}" font-family="${CARD_FONT_SANS}" font-size="18" font-weight="700" letter-spacing="2.4" fill="rgba(255,255,255,0.5)" text-anchor="middle">${escapeXml(caption.toUpperCase())}</text>
  ${debate}`
  }
  ${model.mode === "unrated" ? "" : bars}
  ${footer(width, height - 48)}`
  return frame(width, height, inner)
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
