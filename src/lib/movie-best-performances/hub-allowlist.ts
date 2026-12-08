/**
 * Best-performances hubs are scarce and data-driven.
 *
 * A film qualifies when it has at least HUB_MIN_QUALIFYING_ROLES roles
 * (actor credits with a Performance row) that each have at least
 * HUB_MIN_SIGNED_IN_RATINGS_PER_ROLE signed-in ratings (Rating.userId set).
 *
 * HUB_ENABLED_SLUGS is a manual override: force-enable a slug even when the
 * live DB is below the threshold (preview / emergency). Production enablement
 * is re-evaluated from the DB on every request / sitemap generation — never
 * hard-coded to a target hub count.
 */

import type { PrismaClient } from "@prisma/client"

export const HUB_MIN_QUALIFYING_ROLES = 3
export const HUB_MIN_SIGNED_IN_RATINGS_PER_ROLE = 3

/**
 * Manual override allowlist. Keep as a safety net / force-enable; eligibility
 * for new hubs comes from {@link listEligibleHubMovies}.
 */
export const HUB_ENABLED_SLUGS = ["the-odyssey-2026"] as const

const OVERRIDE = new Set<string>(HUB_ENABLED_SLUGS)

export type HubEligibilityRow = {
  slug: string
  title: string
  year: number
  /** Roles with ≥ HUB_MIN_SIGNED_IN_RATINGS_PER_ROLE signed-in ratings. */
  qualifyingRoleCount: number
}

/** Pure: does a qualifying-role count meet the hub threshold? */
export function meetsHubRoleThreshold(qualifyingRoleCount: number): boolean {
  const n = Number.isFinite(qualifyingRoleCount) ? qualifyingRoleCount : 0
  return n >= HUB_MIN_QUALIFYING_ROLES
}

export function isHubOverrideSlug(slug: string): boolean {
  return OVERRIDE.has(slug)
}

/**
 * Sync check against a resolved enabled set, or (when omitted) the override
 * list only. Prefer {@link isHubEnabled} / {@link loadEnabledHubSlugSet} for
 * request/sitemap gating so DB-eligible hubs are included.
 */
export function isHubEnabledSlug(
  slug: string,
  enabled?: ReadonlySet<string>,
): boolean {
  if (enabled) return enabled.has(slug)
  return OVERRIDE.has(slug)
}

/** `/movies/{slug}/best-performances` when enabled; otherwise null. */
export function hubBestPerformancesPath(
  slug: string,
  enabled?: ReadonlySet<string>,
): string | null {
  if (!isHubEnabledSlug(slug, enabled)) return null
  return `/movies/${slug}/best-performances`
}

/**
 * Sync hub paths from a resolved enabled set, or (when omitted) the override
 * list only. Homepage / crawl / offline tooling should prefer
 * {@link listEnabledHubSlugs} + this helper, or pass the set explicitly —
 * never hard-code a hub count.
 */
export function listEnabledHubPaths(enabled?: readonly string[]): string[] {
  const slugs = enabled ?? [...HUB_ENABLED_SLUGS]
  return [...new Set(slugs)].map((slug) => `/movies/${slug}/best-performances`)
}

/**
 * First enabled hub path found in already-loaded filmography (no DB).
 * Pass `enabled` from {@link loadEnabledHubSlugSet} so DB-eligible hubs count.
 */
export function findHubPathInFilmography(
  movies: Array<{ slug?: string | null }>,
  enabled?: ReadonlySet<string>,
): string | null {
  for (const movie of movies) {
    const slug = movie.slug?.trim()
    if (!slug) continue
    const path = hubBestPerformancesPath(slug, enabled)
    if (path) return path
  }
  return null
}

type PrismaHub = Pick<PrismaClient, "$queryRaw">

/**
 * Count distinct actor roles on a film that each have enough signed-in ratings.
 * Requires a Performance row for the actor/movie (same roles the hub lists).
 */
export async function getHubQualifyingRoleCount(
  prisma: PrismaHub,
  slug: string,
): Promise<number> {
  // EXISTS (not JOIN) so multiple Performance rows per actor/movie cannot
  // multiply Rating rows and inflate HAVING COUNT(*) past the threshold.
  const rows = await prisma.$queryRaw<Array<{ qualifyingRoleCount: bigint | number }>>`
    SELECT COUNT(*)::int AS "qualifyingRoleCount"
    FROM (
      SELECT r."actorId"
      FROM "Rating" r
      JOIN "Movie" m ON m.id = r."movieId"
      WHERE (m.slug = ${slug} OR m.id = ${slug})
        AND NOT m."isFeaturette"
        AND r."userId" IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM "Performance" p
          WHERE p."movieId" = m.id AND p."actorId" = r."actorId"
        )
      GROUP BY r."actorId"
      HAVING COUNT(*) >= ${HUB_MIN_SIGNED_IN_RATINGS_PER_ROLE}
    ) q
  `
  return Number(rows[0]?.qualifyingRoleCount ?? 0)
}

/**
 * Films that meet the data threshold (slug present, not a featurette).
 * Ordered by qualifying role count desc, then title.
 */
export async function listEligibleHubMovies(
  prisma: PrismaHub,
): Promise<HubEligibilityRow[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      slug: string
      title: string
      year: number
      qualifyingRoleCount: bigint | number
    }>
  >`
    SELECT
      m.slug AS slug,
      m.title AS title,
      m.year AS year,
      COUNT(*)::int AS "qualifyingRoleCount"
    FROM (
      SELECT r."movieId", r."actorId"
      FROM "Rating" r
      WHERE r."userId" IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM "Performance" p
          WHERE p."movieId" = r."movieId" AND p."actorId" = r."actorId"
        )
      GROUP BY r."movieId", r."actorId"
      HAVING COUNT(*) >= ${HUB_MIN_SIGNED_IN_RATINGS_PER_ROLE}
    ) role_counts
    JOIN "Movie" m ON m.id = role_counts."movieId"
    WHERE NOT m."isFeaturette"
      AND m.slug IS NOT NULL
    GROUP BY m.id, m.slug, m.title, m.year
    HAVING COUNT(*) >= ${HUB_MIN_QUALIFYING_ROLES}
    ORDER BY COUNT(*) DESC, m.title ASC
  `
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    year: r.year,
    qualifyingRoleCount: Number(r.qualifyingRoleCount),
  }))
}

/** Override ∪ DB-eligible slugs (deduped, sorted). */
export async function listEnabledHubSlugs(prisma: PrismaHub): Promise<string[]> {
  const eligible = await listEligibleHubMovies(prisma)
  const set = new Set<string>(HUB_ENABLED_SLUGS)
  for (const row of eligible) {
    if (row.slug) set.add(row.slug)
  }
  return [...set].sort()
}

export async function loadEnabledHubSlugSet(
  prisma: PrismaHub,
): Promise<ReadonlySet<string>> {
  return new Set(await listEnabledHubSlugs(prisma))
}

/** True when override-listed or the film meets the live DB threshold. */
export async function isHubEnabled(
  prisma: PrismaHub,
  slug: string,
): Promise<boolean> {
  if (isHubOverrideSlug(slug)) return true
  const count = await getHubQualifyingRoleCount(prisma, slug)
  return meetsHubRoleThreshold(count)
}
