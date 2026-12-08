/**
 * Pure formatters for catalog-size marketing copy (no DB).
 */

export type CatalogSizeStats = {
  performanceCount: number
  actorCount: number
  /** Distinct actor+movie pairs with ≥1 signed-in rating. */
  communityRatedPerformanceCount: number
}

function formatCompactCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0"
  if (n < 1000) return String(Math.round(n))
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`
  if (n < 1_000_000) return `${Math.round(n / 1000)}K`
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
}

export function formatCatalogSizePhrase(stats: CatalogSizeStats): string {
  const performances = formatCompactCount(stats.performanceCount)
  const actors = formatCompactCount(stats.actorCount)
  const rated = formatCompactCount(stats.communityRatedPerformanceCount)
  return `Catalog: ${performances}+ performances and ${actors}+ actors · ${rated}+ community-rated`
}

/** Soft marketing line without implying every catalog row is community-rated. */
export function formatCatalogSizeMetaDescription(stats: CatalogSizeStats): string {
  return `${formatCatalogSizePhrase(stats)}. Quick single-slider or 5-criteria ratings. Community-driven, growing daily.`
}
