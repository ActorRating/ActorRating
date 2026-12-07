import type { PrismaClient } from "@prisma/client"
import { isEntityCatalogIndexable } from "@/lib/seo/indexable"

/**
 * Align actor/movie robots with sitemap thresholds via shared isEntityCatalogIndexable:
 * indexable when ≥1 community rating OR ≥5 performances on non-featurette titles.
 */
export async function isActorCatalogIndexable(
  prisma: PrismaClient,
  actorId: string,
): Promise<boolean> {
  const hasRating = await prisma.rating.findFirst({
    where: { actorId, movie: { isFeaturette: false } },
    select: { id: true },
  })
  const perfCount = hasRating
    ? 0
    : await prisma.performance.count({
        where: { actorId, movie: { isFeaturette: false } },
      })

  return isEntityCatalogIndexable({
    ratingCount: hasRating ? 1 : 0,
    performanceCount: perfCount,
  })
}

export async function isMovieCatalogIndexable(
  prisma: PrismaClient,
  movieId: string,
): Promise<boolean> {
  const hasRating = await prisma.rating.findFirst({
    where: { movieId },
    select: { id: true },
  })
  const perfCount = hasRating
    ? 0
    : await prisma.performance.count({
        where: { movieId },
      })

  return isEntityCatalogIndexable({
    ratingCount: hasRating ? 1 : 0,
    performanceCount: perfCount,
  })
}
