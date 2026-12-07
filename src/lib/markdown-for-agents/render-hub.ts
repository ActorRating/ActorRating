/**
 * Markdown for /movies/{slug}/best-performances hubs.
 * Scores and counts come only from loadMovieBestPerformancesHub (signed-in).
 */

import type { PrismaClient } from "@prisma/client"
import { isHubEnabledSlug } from "@/lib/movie-best-performances/hub-allowlist"
import { buildHubAnswerFirst } from "@/lib/movie-best-performances/hub-answer-first"
import { loadMovieBestPerformancesHub } from "@/lib/movie-best-performances/load-hub"
import { RANKING_PLAIN_SENTENCE } from "@/lib/movie-best-performances/ranking"
import { getPublicSiteOrigin } from "@/lib/site-url"

function scoreLine(avg10: number | null, count: number): string {
  if (count <= 0 || avg10 == null) return "no signed-in community score yet"
  const ratingWord = count === 1 ? "rating" : "ratings"
  return `${avg10.toFixed(1)}/10 from ${count} signed-in ${ratingWord}`
}

export async function renderBestPerformancesMarkdown(
  prisma: PrismaClient,
  slug: string,
): Promise<string | null> {
  if (!isHubEnabledSlug(slug)) return null

  const hub = await loadMovieBestPerformancesHub(prisma, slug)
  if (!hub) return null

  const base = getPublicSiteOrigin()
  const movieSlug = hub.movie.slug ?? slug
  const yearPart = hub.movie.year ? ` (${hub.movie.year})` : ""
  const hubPath = `/movies/${movieSlug}/best-performances`
  const asOf = new Date()
  const answerFirst = buildHubAnswerFirst({
    movieTitle: hub.movie.title,
    year: hub.movie.year,
    totalSignedInRatings: hub.totalSignedInRatings,
    top: hub.rankedLeadsAndSupporting[0] ?? null,
    asOf,
  })

  const lines: string[] = [
    `# Who gave the best performance in ${hub.movie.title}${yearPart}?`,
    "",
    answerFirst.summary,
    "",
    answerFirst.sourceLine,
    "",
    RANKING_PLAIN_SENTENCE,
    "",
    `Canonical: ${base}${hubPath}`,
    "",
    "## Ranked lead & supporting roles",
    "",
  ]

  if (hub.rankedLeadsAndSupporting.length === 0) {
    lines.push("No lead or supporting roles to rank yet.", "")
  } else {
    hub.rankedLeadsAndSupporting.forEach((row, index) => {
      const actorSlug = row.actorSlug ?? row.actorId
      const role = row.character?.trim()
        ? `${row.actorName} as ${row.character.trim()}`
        : row.actorName
      const rateUrl = `${base}/rate/${movieSlug}/${actorSlug}`
      lines.push(
        `${index + 1}. **${role}** — ${scoreLine(row.avg10, row.count)} — [rate](${rateUrl})`,
      )
    })
    lines.push("")
  }

  if (hub.fullCastMinors.length > 0) {
    lines.push("## Other billed roles", "")
    for (const row of hub.fullCastMinors) {
      const actorSlug = row.actorSlug ?? row.actorId
      const role = row.character?.trim()
        ? `${row.actorName} as ${row.character.trim()}`
        : row.actorName
      const rateUrl = `${base}/rate/${movieSlug}/${actorSlug}`
      lines.push(
        `- **${role}** — ${scoreLine(row.avg10, row.count)} — [rate](${rateUrl})`,
      )
    }
    lines.push("")
  }

  lines.push(
    "## See also",
    "",
    `- [Methodology](${base}/methodology)`,
    `- [Film page](${base}/movies/${movieSlug})`,
    "",
  )

  return lines.join("\n")
}
