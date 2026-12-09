/**
 * List indexable /rate pairs that should appear in the performances sitemap,
 * using the same gates as scripts/generate-sitemaps.ts + admin cohort panel.
 *
 * Local:  npx tsx scripts/list-sitemap-indexable-performances.ts
 * Docker: node /app/scripts/list-sitemap-indexable-performances.js
 * Optional: --missing-from=https://actorrating.com/sitemaps/performances-1.xml
 */
try {
  // Optional locally; production image has DATABASE_URL injected and no dotenv.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("dotenv").config()
} catch {
  // ignore
}

import { PrismaClient } from "@prisma/client"
import { isSelfOnlyCreditPair } from "../src/lib/non-rateable"
import {
  isRatePageIndexable,
  pickIndexableCharacter,
} from "../src/lib/rate-page-seo"
import { isSitemapEligibleRateMovie } from "../src/lib/rate-page-sitemap-eligibility"

/** Must match SYSTEM_USER_ID in movie-ingestion (avoid heavy import in Docker bundle). */
const SYSTEM_USER_ID = "uuid-from-auth-users"

const prisma = new PrismaClient()

const BUILD_ID = "major-role-unique-content-v1-2026-12-09"

type Row = {
  actorId: string
  movieId: string
  actorSlug: string | null
  movieSlug: string | null
  actorName: string
  movieTitle: string
  movieYear: number
  movieGenre: string | null
  movieOverview: string | null
  isFeaturette: boolean
  releaseDate: Date | null
  tier: string
  ratingCount: bigint
  indexingCohort: number
  characters: string[] | null
}

async function main() {
  const missingFromArg = process.argv.find((a) => a.startsWith("--missing-from="))
  const missingFromUrl = missingFromArg?.split("=")[1]

  console.log(`[list-indexable] buildId=${BUILD_ID}`)

  const rows = await prisma.$queryRaw<Row[]>`
    WITH perf AS (
      SELECT DISTINCT ON (p."actorId", p."movieId")
        p."actorId",
        p."movieId",
        p.tier::text AS tier,
        a.name AS "actorName",
        a.slug AS "actorSlug",
        m.title AS "movieTitle",
        m.slug AS "movieSlug",
        m.year AS "movieYear",
        m.genre AS "movieGenre",
        m.overview AS "movieOverview",
        m."isFeaturette" AS "isFeaturette",
        m."releaseDate" AS "releaseDate",
        m."indexingCohort" AS "indexingCohort"
      FROM "Performance" p
      INNER JOIN "Movie" m ON m.id = p."movieId"
      INNER JOIN "Actor" a ON a.id = p."actorId"
      WHERE NOT m."isFeaturette"
        AND p.tier IN ('LEAD', 'SUPPORTING')
        AND (m."releaseDate" IS NULL OR m."releaseDate" <= CURRENT_DATE)
        AND m.year <= EXTRACT(YEAR FROM CURRENT_DATE)::int
      ORDER BY
        p."actorId",
        p."movieId",
        CASE WHEN p."userId" = ${SYSTEM_USER_ID} THEN 0 ELSE 1 END,
        p."order" ASC NULLS LAST,
        p."createdAt" ASC
    ),
    chars AS (
      SELECT
        p."actorId",
        p."movieId",
        ARRAY_AGG(p.character) AS characters
      FROM "Performance" p
      GROUP BY p."actorId", p."movieId"
    ),
    rated AS (
      SELECT r."actorId", r."movieId", COUNT(*)::bigint AS "ratingCount"
      FROM "Rating" r
      WHERE r."userId" IS NOT NULL
      GROUP BY r."actorId", r."movieId"
    )
    SELECT
      p."actorId",
      p."movieId",
      p."actorSlug",
      p."movieSlug",
      p."actorName",
      p."movieTitle",
      p."movieYear",
      p."movieGenre",
      p."movieOverview",
      p."isFeaturette",
      p."releaseDate",
      p.tier,
      COALESCE(r."ratingCount", 0::bigint) AS "ratingCount",
      p."indexingCohort",
      c.characters
    FROM perf p
    LEFT JOIN chars c
      ON c."actorId" = p."actorId" AND c."movieId" = p."movieId"
    LEFT JOIN rated r
      ON r."actorId" = p."actorId" AND r."movieId" = p."movieId"
  `

  const eligible: string[] = []
  let skippedMovie = 0
  let skippedGate = 0
  let skippedSelf = 0
  const selfSamples: string[] = []

  for (const row of rows) {
    const movieSlug = row.movieSlug
    const actorSlug = row.actorSlug
    const href = `/rate/${movieSlug || row.movieId}/${actorSlug || row.actorId}`
    if (
      !isSitemapEligibleRateMovie({
        slug: movieSlug,
        id: row.movieId,
        title: row.movieTitle,
        genre: row.movieGenre,
        overview: row.movieOverview,
        isFeaturette: row.isFeaturette,
        releaseDate: row.releaseDate,
        year: row.movieYear,
      })
    ) {
      skippedMovie += 1
      continue
    }
    if (isSelfOnlyCreditPair(row.characters ?? [])) {
      skippedSelf += 1
      if (selfSamples.length < 20) {
        selfSamples.push(`${href} | ${row.actorName} / ${row.movieTitle} (${row.movieYear})`)
      }
      continue
    }
    if (
      !isRatePageIndexable({
        movieSlug,
        movieTitle: row.movieTitle,
        indexingCohort: row.indexingCohort,
        seededAggregateScore: null,
        communityRatingCount: Number(row.ratingCount),
        tier: row.tier,
        character: pickIndexableCharacter(row.characters ?? []),
      })
    ) {
      skippedGate += 1
      continue
    }
    eligible.push(href)
  }

  eligible.sort()
  console.log(`Eligible sitemap performance URLs: ${eligible.length}`)
  console.log(`  (raw LEAD/SUPPORTING pairs scanned: ${rows.length})`)
  console.log(`  skipped movie filter: ${skippedMovie}`)
  console.log(`  skipped self/archive: ${skippedSelf}`)
  console.log(`  skipped indexability gate: ${skippedGate}`)
  if (selfSamples.length) {
    console.log("  self/archive samples:")
    for (const s of selfSamples) console.log(`    - ${s}`)
  }

  if (missingFromUrl) {
    const res = await fetch(missingFromUrl)
    const xml = await res.text()
    const listed = new Set(
      [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
        try {
          return new URL(m[1]).pathname
        } catch {
          return m[1]
        }
      }),
    )
    const missing = eligible.filter((h) => !listed.has(h))
    console.log(`Missing from ${missingFromUrl}: ${missing.length}`)
    for (const h of missing.slice(0, 50)) console.log(`  ${h}`)
  } else {
    for (const h of eligible.slice(0, 30)) console.log(`  ${h}`)
    if (eligible.length > 30) console.log(`  … +${eligible.length - 30} more`)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
