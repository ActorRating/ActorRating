/**
 * Homepage SSR “strong pages” link set: enabled hubs, featured lists, latest stories.
 * Pure helpers stay free of Prisma / marked so crawl scripts and Jest can reuse them.
 */
import type { PrismaClient } from "@prisma/client"
import {
  hubBestPerformancesPath,
  listEligibleHubMovies,
  listEnabledHubPaths,
  listEnabledHubSlugs,
} from "@/lib/movie-best-performances/hub-allowlist"
import { isHubPageIndexable } from "@/lib/seo/indexable"

export const HOME_FEATURED_LISTS_COUNT = 6
export const HOME_LATEST_STORIES_COUNT = 3

/** Refreshed ranked lists linked from the homepage (content bundle 2026-12-08). */
export const HOME_RANKED_LIST_SLUGS = [
  "how-to-rate-an-acting-performance",
  "the-odyssey-supporting-cast-rated",
  "matt-damon-performances-ranked",
  "leonardo-dicaprio-performances-ranked",
  "best-villain-performances-rated",
  "oscar-winning-performances-rated",
  "johnny-depp-performances-ranked",
] as const

export type StrongPageLink = {
  href: string
  label: string
}

export function featuredListLinksFrom(
  lists: Array<{ slug: string; title: string }>,
  limit: number = HOME_FEATURED_LISTS_COUNT,
): StrongPageLink[] {
  return lists.slice(0, limit).map((list) => ({
    href: `/lists/${list.slug}`,
    label: list.title,
  }))
}

/** Prefer the seven refreshed lists in stable order; fall back to title from loadAllLists. */
export function rankedListLinksFrom(
  lists: Array<{ slug: string; title: string }>,
  slugs: readonly string[] = HOME_RANKED_LIST_SLUGS,
): StrongPageLink[] {
  const bySlug = new Map(lists.map((list) => [list.slug, list.title]))
  return slugs
    .filter((slug) => bySlug.has(slug))
    .map((slug) => ({
      href: `/lists/${slug}`,
      label: bySlug.get(slug)!,
    }))
}

export function allListPathsFrom(
  lists: Array<{ slug: string }>,
): string[] {
  return lists.map((list) => `/lists/${list.slug}`)
}

export function latestStoryLinksFrom(
  stories: Array<{ slug: string; title: string }>,
  limit: number = HOME_LATEST_STORIES_COUNT,
): StrongPageLink[] {
  return stories.slice(0, limit).map((story) => ({
    href: `/stories/${story.slug}`,
    label: story.title,
  }))
}

/**
 * Enabled hubs with honest titles from the DB (no invented names).
 * Uses the same DB-driven enablement gate as hub routes (eligible ∪ override).
 * Skips slugs whose movie row is missing or a featurette.
 */
export async function loadEnabledHubLinks(
  prisma: PrismaClient,
): Promise<StrongPageLink[]> {
  const [slugs, eligible] = await Promise.all([
    listEnabledHubSlugs(prisma),
    listEligibleHubMovies(prisma),
  ])
  const titleBySlug = new Map(
    eligible.map((row) => [row.slug, { title: row.title, year: row.year }] as const),
  )

  const links: StrongPageLink[] = []
  for (const slug of slugs) {
    const href = hubBestPerformancesPath(slug, new Set(slugs))
    if (!href) continue

    let title = titleBySlug.get(slug)?.title
    let year = titleBySlug.get(slug)?.year ?? null
    if (!title) {
      const movie = await prisma.movie.findFirst({
        where: { OR: [{ slug }, { id: slug }] },
        select: { title: true, year: true, isFeaturette: true, slug: true },
      })
      if (!movie || !isHubPageIndexable(!movie.isFeaturette)) continue
      title = movie.title
      year = movie.year ?? null
    }

    const yearPart = year != null ? ` (${year})` : ""
    links.push({
      href,
      label: `Best performances in ${title}${yearPart}`,
    })
  }
  return links
}

/**
 * Static fallback when Prisma is unavailable: override paths only.
 * Neutral label — never invent a film title from the slug.
 */
export function enabledHubLinksWithoutDb(): StrongPageLink[] {
  return listEnabledHubPaths().map((href) => ({
    href,
    label: "Community best-performances ranking",
  }))
}

/**
 * Outbound internal paths the homepage strong-pages block is responsible for.
 * Used by the click-depth script’s offline projection.
 */
export function homepageStrongOutboundPaths(input: {
  hubHrefs: string[]
  featuredListHrefs: string[]
  rankedListHrefs?: string[]
  latestStoryHrefs: string[]
}): string[] {
  return [
    ...input.hubHrefs,
    ...(input.rankedListHrefs ?? []),
    ...input.featuredListHrefs,
    "/lists",
    ...input.latestStoryHrefs,
    "/stories",
  ]
}

/**
 * BFS min click depth from `/` given an adjacency map of path → outbound paths.
 */
export function minClickDepthByPath(
  adjacency: Map<string, readonly string[]>,
  startPath: string = "/",
): Map<string, number> {
  const depths = new Map<string, number>()
  const queue: string[] = [startPath]
  depths.set(startPath, 0)

  while (queue.length > 0) {
    const current = queue.shift()!
    const depth = depths.get(current) ?? 0
    const outs = adjacency.get(current) ?? []
    for (const raw of outs) {
      const next = normalizeInternalPath(raw)
      if (!next) continue
      if (depths.has(next)) continue
      depths.set(next, depth + 1)
      queue.push(next)
    }
  }
  return depths
}

/** Normalize same-site hrefs to pathname-only keys (no query/hash). */
export function normalizeInternalPath(href: string): string | null {
  const trimmed = href.trim()
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("mailto:")) {
    return null
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("//")
  ) {
    try {
      const url = new URL(trimmed)
      return url.pathname || "/"
    } catch {
      return null
    }
  }
  if (!trimmed.startsWith("/")) return null
  const noHash = trimmed.split("#")[0] ?? trimmed
  const noQuery = noHash.split("?")[0] ?? noHash
  if (!noQuery) return null
  return noQuery === "" ? "/" : noQuery
}
