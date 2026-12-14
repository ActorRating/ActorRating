/**
 * Rank list cards from signed-in community counts.
 *
 * Lists without `rankMinRatings` keep editorial order and 1-based numbers.
 * When a threshold is set and at least one entry has a signed-in rating,
 * only entries at or above that count are ranked, by plain average
 * (then by count, then by editorial order). The rest stay in editorial
 * order with no rank number.
 *
 * If enrichment loaded no ratings, fall back to editorial numbering so a
 * database miss does not wipe the snapshot order.
 */

export type ListRankStats = {
  communityAvg10: number | null
  communityRatingCount: number
}

export type RankedListEntry<T> = {
  entry: T
  /** 1-based rank among entries that meet the threshold. Null when unranked. */
  rank: number | null
}

export function assignListRanks<T extends ListRankStats>(
  entries: T[],
  minRatings: number | null | undefined,
): RankedListEntry<T>[] {
  const threshold =
    typeof minRatings === "number" && Number.isFinite(minRatings) && minRatings >= 1
      ? Math.floor(minRatings)
      : null
  const hasRatings = entries.some((entry) => entry.communityRatingCount > 0)
  if (threshold == null || !hasRatings) {
    return entries.map((entry, index) => ({ entry, rank: index + 1 }))
  }

  const indexed = entries.map((entry, index) => ({ entry, index }))
  const ranked = indexed
    .filter((row) => row.entry.communityRatingCount >= threshold)
    .sort((a, b) => {
      const avgA = a.entry.communityAvg10 ?? Number.NEGATIVE_INFINITY
      const avgB = b.entry.communityAvg10 ?? Number.NEGATIVE_INFINITY
      if (avgB !== avgA) return avgB - avgA
      if (b.entry.communityRatingCount !== a.entry.communityRatingCount) {
        return b.entry.communityRatingCount - a.entry.communityRatingCount
      }
      return a.index - b.index
    })
  const early = indexed.filter((row) => row.entry.communityRatingCount < threshold)

  return [
    ...ranked.map((row, index) => ({ entry: row.entry, rank: index + 1 })),
    ...early.map((row) => ({ entry: row.entry, rank: null })),
  ]
}
