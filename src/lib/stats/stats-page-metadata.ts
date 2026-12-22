/**
 * /stats document metadata helpers.
 * Date labels use Europe/Istanbul so they match the live stats page.
 */

export const STATS_PAGE_TITLE =
  "State of ActorRating Ratings — December 2026 | ActorRating"

export const STATS_METADATA_FALLBACK_DESCRIPTION =
  "Live ActorRating community stats: signed-in ratings, top-rated performances, criteria averages and method. Early data."

export type StatsMetadataCounts = {
  generatedAt: string
  signedInRatings: number
  signedInRaters: number
}

/** Calendar date in Europe/Istanbul, e.g. "22 December 2026". */
export function formatIstanbulDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso))
}

export function formatStatsCount(n: number): string {
  return n.toLocaleString("en-US")
}

export function buildStatsMetadataDescription(
  stats: StatsMetadataCounts,
): string {
  return `As of ${formatIstanbulDate(stats.generatedAt)}, ActorRating holds ${formatStatsCount(stats.signedInRatings)} signed-in ratings from ${formatStatsCount(stats.signedInRaters)} raters. Top-rated performances, criteria averages and method. Early data.`
}

export async function resolveStatsMetadataDescription(
  loadStats: () => Promise<StatsMetadataCounts>,
): Promise<string> {
  try {
    return buildStatsMetadataDescription(await loadStats())
  } catch {
    return STATS_METADATA_FALLBACK_DESCRIPTION
  }
}
