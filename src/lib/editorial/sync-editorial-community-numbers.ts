/**
 * Published performance editorials snapshot avg/count at generation time.
 * Live RatePageCrawlShell uses fresh signed-in stats — without a sync step the
 * raw HTML can contradict itself (e.g. crawl shell "9.8/10 · 4 ratings" next to
 * editorial "sit near 9.6/10" / "Only 2 community ratings").
 *
 * Rewrite numeric community claims to match live signed-in stats when available;
 * never invent numbers when live stats are missing or below the public-score gate.
 */

import { MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE } from "@/lib/ratings/community-stats"

export type EditorialSections = {
  overview: string
  scoreAnalysis: string
  communityTake: string
  notableMoments: string
}

export type LiveCommunityNumbers = {
  avg10: number | null
  count: number
}

const AVG_CLAIM_RE =
  /(?:sit near|sit around|headline community average is)\s+\d+(?:\.\d+)?\/10/gi
const COUNT_ONLY_RE =
  /Only\s+\d+\s+community rating(?:s)?\s+have\s+landed\s+so\s+far/gi
const COUNT_WITH_RE = /With\s+\d+\s+community ratings/gi
const HEADLINE_AVG_RE =
  /The headline community average is\s+\d+(?:\.\d+)?\/10/gi
const SIT_NEAR_RE =
  /Community scores currently sit (?:near|around)\s+\d+(?:\.\d+)?\/10/gi

function replaceAvgClaims(text: string, avg10: number): string {
  let out = text
  out = out.replace(
    SIT_NEAR_RE,
    `Community scores currently sit near ${avg10.toFixed(1)}/10`,
  )
  out = out.replace(
    HEADLINE_AVG_RE,
    `The headline community average is ${avg10.toFixed(1)}/10`,
  )
  // Fallback for any remaining "sit near|around X/10" phrasing.
  out = out.replace(AVG_CLAIM_RE, (match) => {
    if (/headline/i.test(match)) {
      return `headline community average is ${avg10.toFixed(1)}/10`
    }
    if (/around/i.test(match)) {
      return `sit around ${avg10.toFixed(1)}/10`
    }
    return `sit near ${avg10.toFixed(1)}/10`
  })
  return out
}

function replaceCountClaims(text: string, count: number): string {
  const n = count
  const only =
    n === 1
      ? `Only 1 community rating has landed so far`
      : `Only ${n} community ratings have landed so far`
  let out = text.replace(COUNT_ONLY_RE, only)
  out = out.replace(COUNT_WITH_RE, `With ${n} community ratings`)
  return out
}

/**
 * Align editorial body copy with live signed-in community stats.
 * When live count is below the public-score gate, strip specific avg/count
 * claims so thin samples cannot present a stale number as current.
 */
export function syncEditorialCommunityNumbers(
  sections: EditorialSections,
  live: LiveCommunityNumbers | null | undefined,
): EditorialSections {
  if (!live || live.count <= 0) {
    return sections
  }

  const showScore =
    live.count >= MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE &&
    live.avg10 != null &&
    live.avg10 > 0

  const mapSection = (text: string): string => {
    let out = replaceCountClaims(text, live.count)
    if (showScore && live.avg10 != null) {
      out = replaceAvgClaims(out, live.avg10)
    } else {
      // Remove concrete averages that would contradict "not enough ratings yet".
      out = out.replace(
        SIT_NEAR_RE,
        "Community ratings are still gathering for this pairing",
      )
      out = out.replace(
        HEADLINE_AVG_RE,
        "A headline community average will appear once enough signed-in ratings land",
      )
    }
    return out
  }

  return {
    overview: mapSection(sections.overview),
    scoreAnalysis: mapSection(sections.scoreAnalysis),
    communityTake: mapSection(sections.communityTake),
    notableMoments: mapSection(sections.notableMoments),
  }
}
