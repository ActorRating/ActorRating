/**
 * Cover thumbs for the lists index. Two lookups total — not full entry
 * enrichment. The index used to call enrichListEntries once per list, and
 * each call ran the best-performances hub scan, which saturated the DB pool
 * while Next prefetched every list link.
 */
import "server-only"
import { prisma } from "@/lib/prisma"
import type { ListEntryFrontmatter } from "./load-lists"

export type ListCover = {
  actorImageUrl: string | null
  moviePosterUrl: string | null
}

export async function loadListCoverImages(
  items: Array<{ slug: string; entry: ListEntryFrontmatter | undefined }>,
): Promise<Record<string, ListCover>> {
  const out: Record<string, ListCover> = {}
  for (const item of items) {
    out[item.slug] = { actorImageUrl: null, moviePosterUrl: null }
  }
  const usable = items.filter(
    (item): item is { slug: string; entry: ListEntryFrontmatter } =>
      Boolean(item.entry),
  )
  if (usable.length === 0) return out

  const actorSlugs = [...new Set(usable.map((item) => item.entry.actorSlug))]
  const movieSlugs = [...new Set(usable.map((item) => item.entry.movieSlug))]

  const [actors, movies] = await Promise.all([
    prisma.actor.findMany({
      where: { slug: { in: actorSlugs } },
      select: { slug: true, imageUrl: true },
    }),
    prisma.movie.findMany({
      where: { slug: { in: movieSlugs }, isFeaturette: false },
      select: { slug: true, posterUrl: true },
    }),
  ])

  const actorBySlug = new Map(
    actors.filter((row) => row.slug).map((row) => [row.slug as string, row.imageUrl]),
  )
  const posterBySlug = new Map(
    movies.filter((row) => row.slug).map((row) => [row.slug as string, row.posterUrl]),
  )

  for (const item of usable) {
    out[item.slug] = {
      actorImageUrl: actorBySlug.get(item.entry.actorSlug) ?? null,
      moviePosterUrl: posterBySlug.get(item.entry.movieSlug) ?? null,
    }
  }
  return out
}
