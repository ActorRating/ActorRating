/**
 * Generate public/llms.txt and public/llms-full.txt (plus .well-known copies)
 * from DB-driven hub enablement and curated lists — same sources as hub pages /lists.
 *
 * Production (Docker): runs on container start via docker-entrypoint.sh after
 * sitemaps, so "Last updated" and enabled hubs stay current without a hand edit.
 *
 * Local: npx tsx scripts/generate-llms-txt.ts
 *        npx tsx scripts/generate-llms-txt.ts --offline-hub-titles
 *
 * --offline-hub-titles: when DATABASE_URL is unavailable, resolve hub titles by
 * fetching the live hub HTML for override slugs (read-only). Never invents titles.
 */

import * as fs from "fs"
import * as path from "path"
import {
  HUB_ENABLED_SLUGS,
  listEligibleHubMovies,
  listEnabledHubSlugs,
} from "../src/lib/movie-best-performances/hub-allowlist"
import { isHubPageIndexable } from "../src/lib/seo/indexable"
import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  formatLlmsLastUpdated,
  type LlmsHubEntry,
  type LlmsListEntry,
} from "../src/lib/seo/llms-txt"
import { loadAllLists } from "../src/lib/lists/load-lists"

function resolveRepoRoot(): string {
  // Prefer cwd (Docker WORKDIR=/app). Bundled __dirname is scripts/, so ".." works
  // there; avoid writing to "/" when the bundle is executed from elsewhere.
  const candidates = [
    process.cwd(),
    path.join(__dirname, ".."),
    path.join(__dirname, "..", ".."),
  ]
  for (const root of candidates) {
    if (
      fs.existsSync(path.join(root, "public")) &&
      fs.existsSync(path.join(root, "content", "lists"))
    ) {
      return root
    }
  }
  return path.join(__dirname, "..")
}

const REPO_ROOT = resolveRepoRoot()
const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || "https://actorrating.com").replace(
  /\/$/,
  "",
)

const OUT_FILES = [
  path.join(REPO_ROOT, "public", "llms.txt"),
  path.join(REPO_ROOT, "public", "llms-full.txt"),
  path.join(REPO_ROOT, "public", ".well-known", "llms.txt"),
  path.join(REPO_ROOT, "public", ".well-known", "llms-full.txt"),
] as const

function hasFlag(name: string): boolean {
  return process.argv.includes(name)
}

async function loadHubsFromDb(): Promise<LlmsHubEntry[] | null> {
  if (!process.env.DATABASE_URL) return null
  // Use @prisma/client directly so offline generation can skip prisma.ts
  // (which throws when DATABASE_URL is unset).
  const { PrismaClient } = await import("@prisma/client")
  const prisma = new PrismaClient()
  try {
    const [slugs, eligible] = await Promise.all([
      listEnabledHubSlugs(prisma),
      listEligibleHubMovies(prisma),
    ])
    console.log(
      `[llms] DB-driven hubs: ${eligible.length} eligible; ${slugs.length} enabled (∪ override)`,
    )
    for (const row of eligible) {
      console.log(
        `[llms]   eligible: ${row.slug} (${row.title} ${row.year}, ${row.qualifyingRoleCount} qualifying roles)`,
      )
    }

    const titleBySlug = new Map(
      eligible.map((row) => [row.slug, row] as const),
    )
    const hubs: LlmsHubEntry[] = []
    for (const slug of slugs) {
      const fromEligible = titleBySlug.get(slug)
      if (fromEligible) {
        hubs.push({
          slug: fromEligible.slug,
          title: fromEligible.title,
          year: fromEligible.year ?? null,
        })
        continue
      }
      // Override-only slug: load title from Movie row (never invent).
      const movie = await prisma.movie.findFirst({
        where: { OR: [{ slug }, { id: slug }] },
        select: { title: true, year: true, slug: true, isFeaturette: true },
      })
      if (!movie || !isHubPageIndexable(!movie.isFeaturette)) {
        console.warn(`[llms] Skipping hub slug=${slug}: missing or featurette`)
        continue
      }
      hubs.push({
        slug: movie.slug ?? slug,
        title: movie.title,
        year: movie.year ?? null,
      })
    }
    return hubs
  } catch (err) {
    console.warn("[llms] DB hub lookup failed:", err instanceof Error ? err.message : err)
    return null
  } finally {
    await prisma.$disconnect().catch(() => undefined)
  }
}

/**
 * Offline fallback: probe override slugs on the live site (read-only).
 * Full DB-driven discovery requires DATABASE_URL.
 */
async function loadHubsFromLiveHtml(): Promise<LlmsHubEntry[]> {
  const hubs: LlmsHubEntry[] = []
  for (const slug of HUB_ENABLED_SLUGS) {
    const url = `${BASE_URL}/movies/${slug}/best-performances`
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": "ActorRating-llms-generate/1.0", accept: "text/html" },
    })
    if (res.status !== 200) {
      console.warn(`[llms] Live hub ${url} returned ${res.status} — omitting`)
      continue
    }
    const html = await res.text()
    const titleMatch = html.match(
      /Who Gave the Best Performance in ([^?<]+?)(?:\s*\((\d{4})\))?\s*\?/i,
    )
    if (!titleMatch) {
      throw new Error(
        `[llms] Could not parse film title from live hub HTML for ${slug} (refusing to invent)`,
      )
    }
    hubs.push({
      slug,
      title: titleMatch[1].trim(),
      year: titleMatch[2] ? Number(titleMatch[2]) : null,
    })
  }
  return hubs
}

function loadLists(): LlmsListEntry[] {
  return loadAllLists().map((l) => ({ slug: l.slug, title: l.title }))
}

function writeOutputs(llms: string, full: string): void {
  const wellKnownDir = path.join(REPO_ROOT, "public", ".well-known")
  fs.mkdirSync(wellKnownDir, { recursive: true })
  fs.writeFileSync(OUT_FILES[0], llms, "utf-8")
  fs.writeFileSync(OUT_FILES[1], full, "utf-8")
  fs.writeFileSync(OUT_FILES[2], llms, "utf-8")
  fs.writeFileSync(OUT_FILES[3], full, "utf-8")
  for (const f of OUT_FILES) {
    console.log(`[llms] Wrote ${path.relative(REPO_ROOT, f)}`)
  }
}

async function main() {
  const lastUpdated = formatLlmsLastUpdated()
  const lists = loadLists()
  console.log(`[llms] Loaded ${lists.length} curated list(s) from content/lists`)

  let hubs = await loadHubsFromDb()
  if (!hubs) {
    if (!hasFlag("--offline-hub-titles")) {
      throw new Error(
        "DATABASE_URL unavailable. Pass --offline-hub-titles to resolve hub titles from the live site (read-only), or set DATABASE_URL.",
      )
    }
    console.log("[llms] Resolving hub titles from live HTML (--offline-hub-titles)")
    hubs = await loadHubsFromLiveHtml()
  }
  console.log(
    `[llms] Enabled hubs (${hubs.length}): ${hubs.map((h) => h.slug).join(", ") || "(none)"}`,
  )

  const input = { baseUrl: BASE_URL, hubs, lists, lastUpdated }
  const llms = buildLlmsTxt(input)
  const full = buildLlmsFullTxt(input)
  writeOutputs(llms, full)
  console.log(`[llms] Last updated: ${lastUpdated}`)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[llms] FATAL:", err)
    process.exit(1)
  })
