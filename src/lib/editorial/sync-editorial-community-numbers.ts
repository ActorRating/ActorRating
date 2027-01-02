/**
 * Published performance editorials snapshot avg/count/dimensions at generation
 * time. The /rate header (RatePageCrawlShell + community-stats API) uses a live
 * signed-in aggregate. Overlay that same live object onto the notes at render
 * so raw HTML never contradicts the header.
 *
 * Under 3 ratings the notes still keep the criteria breakdown and the
 * "stronger rated turns" line when a live average exists — matching the
 * existing editorial template, not the crawl-shell public-score gate.
 */

import type { CommunityStatsResult } from "@/lib/ratings/community-stats"
import {
  buildCommunityNotableEmphasis,
  buildCommunityOverviewScoreSentence,
  buildCommunityScoreAnalysis,
  buildCommunityTake,
  communityCopyStatsFromLive,
} from "@/lib/editorial/performance-editorial-template"

export type EditorialSections = {
  overview: string
  scoreAnalysis: string
  communityTake: string
  notableMoments: string
}

export type LiveCommunityNumbers = {
  avg10: number | null
  count: number
  dimensions?: Record<string, number | null> | null
}

const OVERVIEW_SCORE_RE =
  /Community scores currently sit (?:near|around) \d+(?:\.\d+)?\/10[^.]*\.|Community ratings are still gathering for this pairing, so early impressions matter more than a settled score\./gi

const RADAR_LEAN_RE =
  /The radar lean is clearest in [^.]+, where raters tend to reward the performance most consistently\.|The five-criteria radar is still light on data, so no single dimension dominates yet\./gi

const SOFT_SPOTS_RE =
  /Relative soft spots show up around [^.]+, which is where disagreement often concentrates\.|As more detailed ratings arrive, weakest and strongest axes will separate more clearly\./gi

const BREAKDOWN_RE =
  /Breakdown: .+?\. Use those axes to decide whether the work impresses you for emotional range, believability, technique, screen presence, or chemistry\./gi

const COUNT_SENTENCE_RE =
  /With \d+ community ratings, the consensus[\s\S]*?(?:hot takes|dimension averages)\.|Only \d+ community ratings? ha(?:s|ve) landed so far, so treat the average as an early read rather than a locked verdict\.|No signed community ratings are recorded yet — seed context may exist for browsing, but consensus copy should stay cautious until people rate\./gi

const HEADLINE_SENTENCE_RE =
  /The headline community average is \d+(?:\.\d+)?\/10 across [^.]+?\.|Once ratings arrive, the headline average will summarize those five craft criteria on a 0–10 scale\./gi

const NOTABLE_EMPHASIS_RE =
  /Given the current radar emphasis on [^.]+?, prioritize scenes \(or stretches of scenes\) where that quality is most exposed — not plot shock, but delivery, physical choice, and listening\.|Prioritize stretches where the actor must hold attention without spectacle: reaction shots, held silence, and exchanges that depend on chemistry rather than exposition\./gi

function liveDimensions(
  live: LiveCommunityNumbers | CommunityStatsResult,
): Record<string, number | null> | null {
  if ("dimensions" in live && live.dimensions) return live.dimensions
  return null
}

function looksLikeTemplateScoreAnalysis(text: string): boolean {
  return /Use those axes to decide whether the work impresses you/.test(text)
}

function looksLikeTemplateCommunityTake(text: string): boolean {
  return /dimension sliders are the best way to show where you part company/.test(text)
}

function replaceOrKeep(text: string, pattern: RegExp, replacement: string): string {
  pattern.lastIndex = 0
  if (!pattern.test(text)) return text
  pattern.lastIndex = 0
  return text.replace(pattern, replacement)
}

/**
 * Align editorial body copy with the same live signed-in community stats the
 * header uses. Rewrites count, headline average, per-criterion breakdown, and
 * the related template sentences. Does not invent numbers when live stats are
 * missing (query failure).
 */
export function syncEditorialCommunityNumbers(
  sections: EditorialSections,
  live: LiveCommunityNumbers | CommunityStatsResult | null | undefined,
): EditorialSections {
  if (!live) return sections

  const copyStats = communityCopyStatsFromLive({
    avg10: live.avg10,
    count: live.count,
    dimensions: liveDimensions(live),
  })
  const overviewScore = buildCommunityOverviewScoreSentence(copyStats.avg10)
  const scoreAnalysisLive = buildCommunityScoreAnalysis(copyStats)
  const communityTakeLive = buildCommunityTake(copyStats)
  const notableEmphasis = buildCommunityNotableEmphasis(copyStats.strongestDimensions)
  RADAR_LEAN_RE.lastIndex = 0
  SOFT_SPOTS_RE.lastIndex = 0
  BREAKDOWN_RE.lastIndex = 0
  COUNT_SENTENCE_RE.lastIndex = 0
  HEADLINE_SENTENCE_RE.lastIndex = 0
  const radarLean =
    scoreAnalysisLive.match(RADAR_LEAN_RE)?.[0] ??
    "The five-criteria radar is still light on data, so no single dimension dominates yet."
  const softSpots =
    scoreAnalysisLive.match(SOFT_SPOTS_RE)?.[0] ??
    "As more detailed ratings arrive, weakest and strongest axes will separate more clearly."
  const breakdown =
    scoreAnalysisLive.match(BREAKDOWN_RE)?.[0] ??
    "Breakdown: dimension averages are still forming. Use those axes to decide whether the work impresses you for emotional range, believability, technique, screen presence, or chemistry."
  const countSentence =
    communityTakeLive.match(COUNT_SENTENCE_RE)?.[0] ??
    "No signed community ratings are recorded yet — seed context may exist for browsing, but consensus copy should stay cautious until people rate."
  const headlineSentence =
    communityTakeLive.match(HEADLINE_SENTENCE_RE)?.[0] ??
    "Once ratings arrive, the headline average will summarize those five craft criteria on a 0–10 scale."

  const overview = replaceOrKeep(sections.overview, OVERVIEW_SCORE_RE, overviewScore)

  const scoreAnalysis = looksLikeTemplateScoreAnalysis(sections.scoreAnalysis)
    ? scoreAnalysisLive
    : replaceOrKeep(
        replaceOrKeep(
          replaceOrKeep(sections.scoreAnalysis, RADAR_LEAN_RE, radarLean),
          SOFT_SPOTS_RE,
          softSpots,
        ),
        BREAKDOWN_RE,
        breakdown,
      )

  const communityTake = looksLikeTemplateCommunityTake(sections.communityTake)
    ? communityTakeLive
    : replaceOrKeep(
        replaceOrKeep(sections.communityTake, COUNT_SENTENCE_RE, countSentence),
        HEADLINE_SENTENCE_RE,
        headlineSentence,
      )

  const notableMoments = replaceOrKeep(
    sections.notableMoments,
    NOTABLE_EMPHASIS_RE,
    notableEmphasis,
  )

  return { overview, scoreAnalysis, communityTake, notableMoments }
}
