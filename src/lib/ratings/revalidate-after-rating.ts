/**
 * On-demand revalidation for public HTML that embeds community scores.
 * Keep paths tight — do not blanket-revalidate the whole site.
 */

import "server-only"
import { revalidatePath } from "next/cache"
import type { PrismaClient } from "@prisma/client"
import { isHubEnabled } from "@/lib/movie-best-performances/hub-allowlist"

export async function revalidatePathsAfterRating(
  prisma: PrismaClient,
  input: {
    actorId: string
    movieId: string
    actorSlug?: string | null
    movieSlug?: string | null
  },
): Promise<void> {
  const [actor, movie] = await Promise.all([
    input.actorSlug
      ? Promise.resolve({ slug: input.actorSlug })
      : prisma.actor.findUnique({
          where: { id: input.actorId },
          select: { slug: true },
        }),
    input.movieSlug
      ? Promise.resolve({ slug: input.movieSlug })
      : prisma.movie.findUnique({
          where: { id: input.movieId },
          select: { slug: true },
        }),
  ])

  const actorSeg = actor?.slug || input.actorId
  const movieSeg = movie?.slug || input.movieId

  revalidatePath(`/rate/${movieSeg}/${actorSeg}`)
  revalidatePath(`/movies/${movieSeg}`)
  revalidatePath(`/actors/${actorSeg}`)
  revalidatePath("/lists")
  revalidatePath("/stories")

  try {
    if (await isHubEnabled(prisma, movieSeg)) {
      revalidatePath(`/movies/${movieSeg}/best-performances`)
    }
  } catch {
    /* hub check failed — rate/movie paths above still revalidated */
  }

  // List detail pages embed live community averages for entries.
  revalidatePath("/lists", "layout")
}
