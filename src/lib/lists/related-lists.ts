/**
 * Compute related lists for a list page footer.
 */
import type { ParsedListDocument, ListEntryFrontmatter } from "./load-lists"

type RelatedListCandidate = {
  slug: string
  title: string
  overlapCount: number
  publishedAt: Date
}

function collectAllSlugs(list: ParsedListDocument): {
  actorSlugs: Set<string>
  movieSlugs: Set<string>
} {
  const actorSlugs = new Set<string>()
  const movieSlugs = new Set<string>()

  for (const entry of list.entries) {
    actorSlugs.add(entry.actorSlug)
    movieSlugs.add(entry.movieSlug)
  }

  if (list.mentions) {
    for (const mention of list.mentions) {
      actorSlugs.add(mention.actorSlug)
      movieSlugs.add(mention.movieSlug)
    }
  }

  return { actorSlugs, movieSlugs }
}

function countOverlap(
  currentSlugs: { actorSlugs: Set<string>; movieSlugs: Set<string> },
  otherList: ParsedListDocument,
): number {
  let count = 0

  for (const entry of otherList.entries) {
    if (currentSlugs.actorSlugs.has(entry.actorSlug)) count++
    if (currentSlugs.movieSlugs.has(entry.movieSlug)) count++
  }

  if (otherList.mentions) {
    for (const mention of otherList.mentions) {
      if (currentSlugs.actorSlugs.has(mention.actorSlug)) count++
      if (currentSlugs.movieSlugs.has(mention.movieSlug)) count++
    }
  }

  return count
}

export type RelatedList = {
  slug: string
  title: string
}

/**
 * Compute related lists for the given list:
 * - If relatedListSlugs override is present, use it
 * - Otherwise, rank by overlap (shared actorSlug/movieSlug) then by recency
 * - Fill with recency if fewer than 2 overlapping lists
 * - Exclude the current list itself
 */
export function computeRelatedLists(
  currentList: ParsedListDocument,
  allLists: ParsedListDocument[],
  options: {
    /** Maximum number of related lists to return (default 3) */
    maxCount?: number
    /** Slugs to always exclude (e.g., current list, how-to if on how-to page) */
    excludeSlugs?: string[]
  } = {},
): RelatedList[] {
  const maxCount = options.maxCount ?? 3
  const excludeSlugs = new Set([
    currentList.slug,
    ...(options.excludeSlugs ?? []),
  ])

  // If manual override is present, use it
  if (currentList.relatedListSlugs && currentList.relatedListSlugs.length > 0) {
    return currentList.relatedListSlugs
      .filter((slug) => !excludeSlugs.has(slug))
      .slice(0, maxCount)
      .map((slug) => {
        const list = allLists.find((l) => l.slug === slug)
        return {
          slug,
          title: list?.title ?? slug,
        }
      })
  }

  const currentSlugs = collectAllSlugs(currentList)

  const candidates: RelatedListCandidate[] = allLists
    .filter((list) => !excludeSlugs.has(list.slug))
    .map((list) => ({
      slug: list.slug,
      title: list.title,
      overlapCount: countOverlap(currentSlugs, list),
      publishedAt: list.publishedAt,
    }))

  // Sort by overlap (descending), then by recency (descending)
  candidates.sort((a, b) => {
    if (a.overlapCount !== b.overlapCount) {
      return b.overlapCount - a.overlapCount
    }
    return b.publishedAt.getTime() - a.publishedAt.getTime()
  })

  // Take up to maxCount, prioritizing those with overlap
  const withOverlap = candidates.filter((c) => c.overlapCount > 0)
  const withoutOverlap = candidates.filter((c) => c.overlapCount === 0)

  const selected = [
    ...withOverlap.slice(0, maxCount),
    ...withoutOverlap.slice(0, Math.max(0, maxCount - withOverlap.length)),
  ].slice(0, maxCount)

  return selected.map((c) => ({ slug: c.slug, title: c.title }))
}
