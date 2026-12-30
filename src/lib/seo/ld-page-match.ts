/**
 * Parse rate-page HTML for visible community scores vs JSON-LD AggregateRating.
 * Used by scripts/check-ld-matches-page.ts and unit tests.
 *
 * Rate pages rate a performance, not the film — Movie nodes must not carry
 * AggregateRating. When AggregateRating is present anywhere, its numbers must
 * match the signed-in community copy Google sees in the HTML.
 */

import { movieNodeAggregateRatings } from "@/lib/seo/aggregate-rating-jsonld"

export type VisibleCommunityScore = {
  avg10: number | null
  count: number | null
}

export type LdMatchResult = {
  ok: boolean
  path: string
  visible: VisibleCommunityScore
  movieAggregates: Array<{ ratingValue: string; ratingCount: string }>
  errors: string[]
}

/** Extract ld+json script bodies from HTML (order preserved). */
export function extractLdJsonScripts(html: string): unknown[] {
  const out: unknown[] = []
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) != null) {
    const raw = m[1]?.trim()
    if (!raw) continue
    try {
      out.push(JSON.parse(raw))
    } catch {
      // Ignore malformed blocks; match check will flag missing expected shape.
    }
  }
  return out
}

/**
 * Visible signed-in community average + count from SSR editorial / consensus copy.
 * Prefers "headline community average is X/10" and "Only N community rating(s)" /
 * "With N community ratings". Returns nulls when the page has no community yet.
 */
export function parseVisibleCommunityScore(html: string): VisibleCommunityScore {
  // Strip scripts/styles so RSC payload noise does not invent counts.
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")

  let avg10: number | null = null
  const headline = text.match(
    /headline community average is\s+(\d+(?:\.\d+)?)\s*\/\s*10/i,
  )
  if (headline) {
    avg10 = Number(headline[1])
  } else {
    const near = text.match(
      /Community scores currently sit (?:near|around)\s+(\d+(?:\.\d+)?)\s*\/\s*10/i,
    )
    if (near) avg10 = Number(near[1])
  }

  let count: number | null = null
  const only = text.match(
    /Only\s+(\d+)\s+community ratings?\s+ha(?:s|ve)\s+landed/i,
  )
  if (only) {
    count = Number(only[1])
  } else {
    const withN = text.match(/With\s+(\d+)\s+community ratings/i)
    if (withN) count = Number(withN[1])
  }

  // Explicit zero / none copy
  if (
    count == null &&
    /No signed community ratings are recorded yet/i.test(text)
  ) {
    count = 0
  }

  return {
    avg10: avg10 != null && Number.isFinite(avg10) ? avg10 : null,
    count: count != null && Number.isFinite(count) ? count : null,
  }
}

export function collectMovieAggregatesFromLdDocs(
  docs: unknown[],
): Array<{ ratingValue: string; ratingCount: string }> {
  const out: Array<{ ratingValue: string; ratingCount: string }> = []
  for (const doc of docs) {
    out.push(...movieNodeAggregateRatings(doc))
  }
  return out
}

/**
 * Acceptance for a /rate page:
 * - Movie AggregateRating must be absent (performance score ≠ film rating).
 * - If any Movie AggregateRating slipped in, its value/count must equal visible
 *   community numbers (defense in depth for regressions).
 */
export function checkRatePageLdMatchesVisible(
  path: string,
  html: string,
): LdMatchResult {
  const visible = parseVisibleCommunityScore(html)
  const docs = extractLdJsonScripts(html)
  const movieAggregates = collectMovieAggregatesFromLdDocs(docs)
  const errors: string[] = []

  if (movieAggregates.length > 0) {
    errors.push(
      `Movie AggregateRating present on rate page (performance score must not attach to Movie): ${JSON.stringify(movieAggregates)}`,
    )
    for (const ar of movieAggregates) {
      const ldValue = Number(ar.ratingValue)
      const ldCount = Number(ar.ratingCount)
      if (visible.avg10 != null && Number.isFinite(ldValue)) {
        if (Math.abs(ldValue - visible.avg10) > 0.05) {
          errors.push(
            `LD ratingValue ${ar.ratingValue} != visible community ${visible.avg10}`,
          )
        }
      }
      if (visible.count != null && Number.isFinite(ldCount)) {
        if (ldCount !== visible.count) {
          errors.push(
            `LD ratingCount ${ar.ratingCount} != visible community count ${visible.count}`,
          )
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    path,
    visible,
    movieAggregates,
    errors,
  }
}
