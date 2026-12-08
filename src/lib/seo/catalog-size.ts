/**
 * DB-backed catalog size for meta / About / WebSite JSON-LD.
 */

import "server-only"
import { prisma } from "@/lib/prisma"
import { cacheGet, cacheSet, makeCacheKey } from "@/lib/cache"
import type { CatalogSizeStats } from "@/lib/seo/catalog-size-copy"

export type { CatalogSizeStats }
export {
  formatCatalogSizePhrase,
  formatCatalogSizeMetaDescription,
} from "@/lib/seo/catalog-size-copy"

const CACHE_TTL_SECONDS = 3600

export async function getCatalogSizeStats(): Promise<CatalogSizeStats> {
  const key = makeCacheKey("catalog-size", ["v1"])
  const cached = await cacheGet<CatalogSizeStats>(key)
  if (
    cached &&
    typeof cached.performanceCount === "number" &&
    typeof cached.actorCount === "number" &&
    typeof cached.communityRatedPerformanceCount === "number"
  ) {
    return cached
  }

  const [performanceCount, actorCount, ratedRows] = await Promise.all([
    prisma.performance.count(),
    prisma.actor.count(),
    prisma.$queryRaw<Array<{ count: bigint | number }>>`
      SELECT COUNT(*)::bigint AS count
      FROM (
        SELECT 1
        FROM "Rating"
        WHERE "userId" IS NOT NULL
        GROUP BY "actorId", "movieId"
      ) AS rated_pairs
    `,
  ])

  const stats: CatalogSizeStats = {
    performanceCount,
    actorCount,
    communityRatedPerformanceCount: Number(ratedRows[0]?.count ?? 0),
  }
  await cacheSet(key, stats, CACHE_TTL_SECONDS)
  return stats
}
