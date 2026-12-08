/**
 * Report min click depth from `/` to hubs, lists, and other strong pages.
 *
 * Modes:
 *   (default) Crawl a live/base site with BFS over same-origin <a href>.
 *   --offline-projection — build the post-change homepage graph from the same
 *              helpers the SSR block uses (no HTTP). Use for local evidence
 *              before Coolify deploy.
 *
 * Usage:
 *   npx tsx scripts/check-homepage-click-depth.ts
 *   npx tsx scripts/check-homepage-click-depth.ts --base-url=https://actorrating.com
 *   npx tsx scripts/check-homepage-click-depth.ts --offline-projection
 *   npx tsx scripts/check-homepage-click-depth.ts --max-depth=3 --concurrency=8
 *
 * Env: CLICK_DEPTH_BASE_URL (default https://actorrating.com)
 */

import fs from "fs"
import path from "path"
import matter from "gray-matter"
import {
  HOME_FEATURED_LISTS_COUNT,
  allListPathsFrom,
  featuredListLinksFrom,
  homepageStrongOutboundPaths,
  latestStoryLinksFrom,
  minClickDepthByPath,
  normalizeInternalPath,
  rankedListLinksFrom,
} from "../src/lib/home-strong-pages"
import { listEnabledHubPaths } from "../src/lib/movie-best-performances/hub-allowlist"
import { loadAllLists } from "../src/lib/lists/load-lists"

const DEFAULT_BASE = "https://actorrating.com"

function argValue(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`${name}=`))
  return hit?.slice(name.length + 1)
}

function hasFlag(name: string): boolean {
  return process.argv.includes(name)
}

function parseArgs() {
  const baseUrl = (
    argValue("--base-url") ||
    process.env.CLICK_DEPTH_BASE_URL ||
    DEFAULT_BASE
  ).replace(/\/$/, "")
  const concurrency = Math.max(
    1,
    Number(argValue("--concurrency") || process.env.CLICK_DEPTH_CONCURRENCY || 8),
  )
  const timeoutMs = Math.max(
    1000,
    Number(argValue("--timeout-ms") || process.env.CLICK_DEPTH_TIMEOUT_MS || 25000),
  )
  const maxDepth = Math.max(
    1,
    Number(argValue("--max-depth") || process.env.CLICK_DEPTH_MAX || 3),
  )
  const offlineProjection =
    hasFlag("--offline-projection") ||
    process.env.CLICK_DEPTH_OFFLINE_PROJECTION === "1"
  return { baseUrl, concurrency, timeoutMs, maxDepth, offlineProjection }
}

/** Filesystem stories only — avoids importing prisma via load-editorial. */
function loadStoryCardsFromFiles(): Array<{ slug: string; title: string; publishedAt: Date }> {
  const dir = path.join(process.cwd(), "content", "stories")
  if (!fs.existsSync(dir)) return []
  const docs: Array<{ slug: string; title: string; publishedAt: Date }> = []
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".md") || file.startsWith("_")) continue
    const raw = fs.readFileSync(path.join(dir, file), "utf-8")
    const { data } = matter(raw)
    if (!data.title || !data.publishedAt) continue
    const publishedAt = new Date(data.publishedAt as string | Date)
    if (Number.isNaN(publishedAt.getTime())) continue
    docs.push({
      slug: file.replace(/\.md$/, ""),
      title: String(data.title),
      publishedAt,
    })
  }
  return docs.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
}

function extractSameOriginHrefs(html: string, baseUrl: string): string[] {
  const hrefs: string[] = []
  const re = /\bhref\s*=\s*(["'])(.*?)\1/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(html)) !== null) {
    const raw = match[2]?.trim()
    if (!raw) continue
    let absolute: URL
    try {
      absolute = new URL(raw, `${baseUrl}/`)
    } catch {
      continue
    }
    if (absolute.origin !== new URL(baseUrl).origin) continue
    const normalized = normalizeInternalPath(absolute.pathname)
    if (normalized) hrefs.push(normalized)
  }
  return [...new Set(hrefs)]
}

async function fetchText(
  url: string,
  timeoutMs: number,
): Promise<{ status: number; body: string }> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "user-agent": "ActorRating-click-depth/1.0",
        accept: "text/html,*/*",
      },
    })
    const body = await res.text()
    return { status: res.status, body }
  } finally {
    clearTimeout(t)
  }
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  async function worker() {
    while (true) {
      const i = next++
      if (i >= items.length) return
      out[i] = await fn(items[i])
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length || 1) }, () => worker()),
  )
  return out
}

function printDepthTable(
  title: string,
  rows: Array<{ path: string; depth: number | undefined; note?: string }>,
) {
  console.log(`\n${title}`)
  console.log("depth\tpath\tnote")
  for (const row of rows) {
    const depthLabel = row.depth == null ? "unreachable" : String(row.depth)
    const note = row.note ? `\t${row.note}` : ""
    console.log(`${depthLabel}\t${row.path}${note}`)
  }
}

function acceptanceNotes(
  depths: Map<string, number>,
  featuredHrefs: string[],
  allListHrefs: string[],
) {
  const hubs = listEnabledHubPaths()
  const remaining = allListHrefs.filter((p) => !featuredHrefs.includes(p))
  const failures: string[] = []
  for (const hub of hubs) {
    if (depths.get(hub) !== 1) {
      failures.push(`hub ${hub} expected depth 1, got ${depths.get(hub) ?? "unreachable"}`)
    }
  }
  for (const path of featuredHrefs) {
    if (depths.get(path) !== 1) {
      failures.push(
        `featured list ${path} expected depth 1, got ${depths.get(path) ?? "unreachable"}`,
      )
    }
  }
  for (const path of remaining) {
    const d = depths.get(path)
    if (d == null || d > 2) {
      failures.push(`list ${path} expected depth ≤2, got ${d ?? "unreachable"}`)
    }
  }
  return failures
}

function runOfflineProjection() {
  console.log("[click-depth] mode=offline-projection")
  const hubs = listEnabledHubPaths()
  const lists = loadAllLists()
  const featured = featuredListLinksFrom(lists)
  const featuredHrefs = featured.map((l) => l.href)
  const rankedHrefs = rankedListLinksFrom(lists).map((l) => l.href)
  const stories = latestStoryLinksFrom(loadStoryCardsFromFiles())
  const allLists = allListPathsFrom(lists)

  const homeOut = homepageStrongOutboundPaths({
    hubHrefs: hubs,
    featuredListHrefs: featuredHrefs,
    rankedListHrefs: rankedHrefs,
    latestStoryHrefs: stories.map((s) => s.href),
  })

  const adjacency = new Map<string, string[]>()
  adjacency.set("/", homeOut)
  adjacency.set("/lists", allLists)
  adjacency.set("/stories", stories.map((s) => s.href))

  for (const list of lists) {
    const listPath = `/lists/${list.slug}`
    const actorPaths = [
      ...new Set(list.entries.map((e) => `/actors/${e.actorSlug}`)),
    ]
    adjacency.set(listPath, actorPaths)
  }

  const depths = minClickDepthByPath(adjacency)

  printDepthTable(
    "Enabled hubs",
    hubs.map((hubPath) => ({
      path: hubPath,
      depth: depths.get(hubPath),
      note: depths.get(hubPath) === 1 ? "ok" : "FAIL expected 1",
    })),
  )
  printDepthTable(
    `Featured lists (newest ${HOME_FEATURED_LISTS_COUNT})`,
    featuredHrefs.map((listPath) => ({
      path: listPath,
      depth: depths.get(listPath),
      note: depths.get(listPath) === 1 ? "ok" : "FAIL expected 1",
    })),
  )
  printDepthTable(
    "Other lists (via /lists)",
    allLists
      .filter((listPath) => !featuredHrefs.includes(listPath))
      .map((listPath) => ({
        path: listPath,
        depth: depths.get(listPath),
        note:
          depths.get(listPath) != null && (depths.get(listPath) as number) <= 2
            ? "ok"
            : "FAIL expected ≤2",
      })),
  )
  printDepthTable(
    "Latest stories on homepage block",
    stories.map((s) => ({ path: s.href, depth: depths.get(s.href) })),
  )

  const sampleActors = [...adjacency.entries()]
    .filter(([listPath]) => listPath.startsWith("/lists/"))
    .flatMap(([, outs]) => outs)
    .slice(0, 12)
  printDepthTable(
    "Sample actor pages reachable from lists",
    [...new Set(sampleActors)].map((actorPath) => ({
      path: actorPath,
      depth: depths.get(actorPath),
    })),
  )

  const failures = acceptanceNotes(depths, featuredHrefs, allLists)
  if (failures.length) {
    console.error("\n[click-depth] ACCEPTANCE FAILED:")
    for (const line of failures) console.error(`  - ${line}`)
    process.exitCode = 1
    return
  }
  console.log(
    "\n[click-depth] ACCEPTANCE OK: hubs + featured lists at depth 1; other lists ≤2.",
  )
}

async function runLiveCrawl(opts: {
  baseUrl: string
  concurrency: number
  timeoutMs: number
  maxDepth: number
}) {
  console.log(
    `[click-depth] mode=live base=${opts.baseUrl} maxDepth=${opts.maxDepth} concurrency=${opts.concurrency}`,
  )

  const lists = loadAllLists()
  const featuredHrefs = featuredListLinksFrom(lists).map((l) => l.href)
  const allListHrefs = allListPathsFrom(lists)

  const adjacency = new Map<string, string[]>()
  const depths = new Map<string, number>([["/", 0]])
  let frontier = ["/"]

  for (let depth = 0; depth < opts.maxDepth; depth++) {
    const batch = frontier.filter((p) => !adjacency.has(p))
    if (batch.length === 0) break

    const fetched = await mapPool(batch, opts.concurrency, async (pagePath) => {
      const url = `${opts.baseUrl}${pagePath === "/" ? "/" : pagePath}`
      try {
        const { status, body } = await fetchText(url, opts.timeoutMs)
        if (status >= 400) {
          return { path: pagePath, hrefs: [] as string[], status }
        }
        return {
          path: pagePath,
          hrefs: extractSameOriginHrefs(body, opts.baseUrl),
          status,
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        console.warn(`[click-depth] fetch failed ${pagePath}: ${msg}`)
        return { path: pagePath, hrefs: [] as string[], status: 0 }
      }
    })

    frontier = []
    for (const row of fetched) {
      adjacency.set(row.path, row.hrefs)
      for (const href of row.hrefs) {
        if (!depths.has(href)) {
          depths.set(href, depth + 1)
          if (depth + 1 < opts.maxDepth) frontier.push(href)
        }
      }
    }
  }

  const discovered = [...depths.entries()].sort((a, b) => {
    if (a[1] !== b[1]) return a[1] - b[1]
    return a[0].localeCompare(b[0])
  })
  printDepthTable(
    "All discovered URLs (min click depth from /)",
    discovered.map(([pagePath, depth]) => ({ path: pagePath, depth })),
  )

  const hubs = listEnabledHubPaths()
  const remaining = allListHrefs.filter((p) => !featuredHrefs.includes(p))

  printDepthTable(
    "Acceptance targets",
    [
      ...hubs.map((hubPath) => ({
        path: hubPath,
        depth: depths.get(hubPath),
        note: "hub",
      })),
      ...featuredHrefs.map((listPath) => ({
        path: listPath,
        depth: depths.get(listPath),
        note: "featured-list",
      })),
      ...remaining.map((listPath) => ({
        path: listPath,
        depth: depths.get(listPath),
        note: "other-list",
      })),
    ],
  )

  const failures = acceptanceNotes(depths, featuredHrefs, allListHrefs)
  if (failures.length) {
    console.error("\n[click-depth] ACCEPTANCE FAILED (live):")
    for (const line of failures) console.error(`  - ${line}`)
    process.exitCode = 1
    return
  }
  console.log(
    "\n[click-depth] ACCEPTANCE OK (live): hubs + featured lists at depth 1; other lists ≤2.",
  )
}

async function main() {
  const args = parseArgs()
  if (args.offlineProjection) {
    runOfflineProjection()
    return
  }
  await runLiveCrawl(args)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
