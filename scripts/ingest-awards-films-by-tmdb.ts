/**
 * One-off / ops ingest for curated awards-season films by TMDB id.
 *
 * Uses the same addMovieFromTmdbId path as admin + catalog sync, with
 * allowUpcomingYear and relaxed quality gates so pre-release / low-vote
 * awards titles still land (cast + movie shell).
 *
 * Usage (prod-capable DATABASE_URL + TMDB_API_KEY required):
 *   npx tsx scripts/ingest-awards-films-by-tmdb.ts
 *   npx tsx scripts/ingest-awards-films-by-tmdb.ts --dry-run
 *   npx tsx scripts/ingest-awards-films-by-tmdb.ts --tmdb-id=950028
 *
 * Prefer letting Coolify's daily catalog-sync cron pick these up after deploy
 * (curated track in runDailyCatalogSync). Use this script when you need the
 * four /movies/* pages before the next cron tick.
 */
import dotenv from "dotenv"
dotenv.config()

import { PrismaClient } from "@prisma/client"
import { addMovieFromTmdbId } from "../src/lib/admin/addMovieFromTitle"
import {
  AWARDS_FILM_TMDB_ENTRIES,
  type AwardsFilmTmdbEntry,
} from "../src/lib/catalog/awards-film-tmdb-ids"

const prisma = new PrismaClient()

function parseArgs(argv: string[]) {
  let dryRun = false
  let onlyTmdbId: number | null = null
  for (const a of argv) {
    if (a === "--dry-run") dryRun = true
    else if (a.startsWith("--tmdb-id=")) {
      onlyTmdbId = parseInt(a.slice("--tmdb-id=".length), 10)
    }
  }
  if (onlyTmdbId != null && !Number.isFinite(onlyTmdbId)) {
    throw new Error("Invalid --tmdb-id")
  }
  return { dryRun, onlyTmdbId }
}

async function ingestOne(entry: AwardsFilmTmdbEntry, dryRun: boolean) {
  const existing = await prisma.movie.findUnique({
    where: { tmdbId: entry.tmdbId },
    select: {
      id: true,
      title: true,
      slug: true,
      castIngestedAt: true,
      _count: { select: { performances: true } },
    },
  })

  if (existing?.castIngestedAt) {
    console.log(
      `[awards-ingest] skip ${entry.title} tmdb=${entry.tmdbId} already ingested slug=${existing.slug} performances=${existing._count.performances}`,
    )
    return { status: "skipped" as const, slug: existing.slug }
  }

  if (dryRun) {
    console.log(
      `[awards-ingest] dry-run would ingest ${entry.title} tmdb=${entry.tmdbId} expectedSlug=${entry.expectedSlug}`,
    )
    return { status: "dry-run" as const, slug: entry.expectedSlug }
  }

  const result = await addMovieFromTmdbId(prisma, entry.tmdbId, {
    allowUpcomingYear: true,
    // Curated awards titles: do not apply theatrical vote/cast floors.
    catalogQuality: false,
    skipFilmography: false,
    maxFilmographyActors: 8,
    maxBillingOrderForFilmography: 12,
  })

  if (!result.ok) {
    console.error(
      `[awards-ingest] FAIL ${entry.title} tmdb=${entry.tmdbId}: ${result.error}`,
    )
    return { status: "failed" as const, error: result.error }
  }

  console.log(
    `[awards-ingest] ${result.exists ? "synced" : "added"} ${result.movie.title} slug=${result.movie.slug} actorsCreated=${result.actorsCreated} performances=${result.performancesUpserted}`,
  )
  return { status: result.exists ? "synced" : "added", slug: result.movie.slug }
}

async function main() {
  if (!process.env.TMDB_API_KEY?.trim()) {
    throw new Error("TMDB_API_KEY is required")
  }

  const { dryRun, onlyTmdbId } = parseArgs(process.argv.slice(2))
  const entries = onlyTmdbId
    ? AWARDS_FILM_TMDB_ENTRIES.filter((e) => e.tmdbId === onlyTmdbId)
    : [...AWARDS_FILM_TMDB_ENTRIES]

  if (entries.length === 0) {
    throw new Error(`No curated awards film with tmdbId=${onlyTmdbId}`)
  }

  console.log(
    `[awards-ingest] ${dryRun ? "dry-run " : ""}ingesting ${entries.length} film(s)`,
  )

  const outcomes = []
  for (const entry of entries) {
    outcomes.push(await ingestOne(entry, dryRun))
  }

  const summary = outcomes.reduce(
    (acc, o) => {
      acc[o.status] = (acc[o.status] ?? 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )
  console.log("[awards-ingest] summary", summary)

  if (outcomes.some((o) => o.status === "failed")) {
    process.exitCode = 1
  }
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
