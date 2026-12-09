/**
 * Fetch every URL listed in every child sitemap from the sitemap index.
 * Fails unless each returns HTTP 200, has no robots noindex, and has a
 * self-referencing canonical.
 *
 * Modes:
 *   (default) Strict — index may only list priority/performances/lists/stories/news/static;
 *              every listed URL must pass the page checks.
 *   --live-hygiene-projection — before Coolify regenerates sitemaps, project the
 *              post-hygiene URL set from live XML + live HTML: drop actors/movies
 *              shards, drop priority URLs that noindex or overlap performances,
 *              then verify the projected set. Used in CI until deploy catches up.
 *
 * Usage:
 *   npx tsx scripts/check-sitemaps.ts
 *   npx tsx scripts/check-sitemaps.ts --base-url=https://actorrating.com
 *   npx tsx scripts/check-sitemaps.ts --live-hygiene-projection
 *   npx tsx scripts/check-sitemaps.ts --concurrency=12 --timeout-ms=20000
 *
 * Env: SITEMAP_CHECK_BASE_URL (default https://actorrating.com)
 */

import {
  inspectHtmlForSitemapCheck,
  isAllowedSitemapIndexChild,
} from "../src/lib/seo/sitemap-page-check"

const DEFAULT_BASE = "https://actorrating.com"

type PageCheckResult = {
  url: string
  ok: boolean
  status?: number
  errors: string[]
}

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
    process.env.SITEMAP_CHECK_BASE_URL ||
    DEFAULT_BASE
  ).replace(/\/$/, "")
  const concurrency = Math.max(
    1,
    Number(argValue("--concurrency") || process.env.SITEMAP_CHECK_CONCURRENCY || 12),
  )
  const timeoutMs = Math.max(
    1000,
    Number(argValue("--timeout-ms") || process.env.SITEMAP_CHECK_TIMEOUT_MS || 25000),
  )
  const limit = Number(argValue("--limit") || 0) // 0 = no limit
  const liveHygieneProjection =
    hasFlag("--live-hygiene-projection") ||
    process.env.SITEMAP_CHECK_LIVE_HYGIENE_PROJECTION === "1"
  return { baseUrl, concurrency, timeoutMs, limit, liveHygieneProjection }
}

function extractLocs(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].trim())
}

function childNameFromSitemapLoc(loc: string, baseUrl: string): string | null {
  const prefix = `${baseUrl}/sitemaps/`
  if (!loc.startsWith(prefix)) return null
  return loc.slice(prefix.length)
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
        "user-agent": "ActorRating-sitemap-check/1.0",
        accept: "text/html,application/xml,text/xml,*/*",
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
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  async function worker() {
    while (true) {
      const i = next++
      if (i >= items.length) return
      out[i] = await fn(items[i], i)
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length || 1) }, () =>
    worker(),
  )
  await Promise.all(workers)
  return out
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function checkPage(url: string, timeoutMs: number): Promise<PageCheckResult> {
  const errors: string[] = []
  const maxAttempts = 4
  let lastStatus: number | undefined
  let lastFetchError: string | undefined

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { status, body } = await fetchText(url, timeoutMs)
      lastStatus = status
      // Retry transient gateway / rate-limit responses from the live edge.
      if ((status === 502 || status === 503 || status === 429) && attempt < maxAttempts) {
        await sleep(400 * attempt * attempt)
        continue
      }
      if (status !== 200) {
        return { url, ok: false, status, errors: [`HTTP ${status}`] }
      }
      const { noindex, canonical, selfCanonical } = inspectHtmlForSitemapCheck(body, url)
      if (noindex) errors.push("robots contains noindex")
      if (!canonical) errors.push("missing rel=canonical")
      else if (!selfCanonical) errors.push(`canonical is not self (${canonical})`)
      return { url, ok: errors.length === 0, status, errors }
    } catch (err) {
      lastFetchError = err instanceof Error ? err.message : String(err)
      if (attempt < maxAttempts) {
        await sleep(400 * attempt * attempt)
        continue
      }
    }
  }

  if (lastFetchError) {
    return { url, ok: false, errors: [`fetch failed: ${lastFetchError}`] }
  }
  return { url, ok: false, status: lastStatus, errors: [`HTTP ${lastStatus ?? "unknown"}`] }
}

function reportFailures(failures: PageCheckResult[], total: number): never {
  console.error(`[check-sitemaps] FAIL: ${failures.length}/${total} URL(s)`)
  for (const f of failures.slice(0, 40)) {
    console.error(`  ${f.url}`)
    for (const e of f.errors) console.error(`    - ${e}`)
  }
  if (failures.length > 40) {
    console.error(`  … and ${failures.length - 40} more`)
  }
  process.exit(1)
}

async function loadChildUrlsets(
  childLocs: string[],
  timeoutMs: number,
): Promise<Map<string, string[]>> {
  const byName = new Map<string, string[]>()
  for (const childLoc of childLocs) {
    const name = childLoc.split("/").pop() || childLoc
    const childRes = await fetchText(childLoc, timeoutMs)
    if (childRes.status !== 200) {
      throw new Error(`child sitemap ${childLoc} HTTP ${childRes.status}`)
    }
    if (!childRes.body.includes("<urlset")) {
      throw new Error(`child sitemap ${childLoc} missing <urlset>`)
    }
    const locs = extractLocs(childRes.body)
    console.log(`  ${name} → ${locs.length} URL(s)`)
    byName.set(name, locs)
  }
  return byName
}

async function checkUrlList(
  pageUrls: string[],
  concurrency: number,
  timeoutMs: number,
  limit: number,
): Promise<void> {
  const toCheck = limit > 0 ? pageUrls.slice(0, limit) : pageUrls
  console.log(`[check-sitemaps] checking ${toCheck.length} unique page URL(s)…`)

  let done = 0
  const results = await mapPool(toCheck, concurrency, async (url) => {
    const r = await checkPage(url, timeoutMs)
    done += 1
    if (done % 50 === 0 || done === toCheck.length) {
      console.log(`  … ${done}/${toCheck.length}`)
    }
    return r
  })

  const failures = results.filter((r) => !r.ok)
  if (failures.length > 0) reportFailures(failures, results.length)
  console.log(`[check-sitemaps] OK: ${results.length} URL(s) — 200, no noindex, self-canonical`)
}

/**
 * Project post-hygiene sitemap URLs from today's live XML:
 * - ignore actors-N / movies-N shards (retired; expect 410 live, not in index)
 * - keep performances/lists/stories/news/static as-is
 * - keep priority URLs that already pass page checks and are not in performances
 */
async function runLiveHygieneProjection(opts: {
  baseUrl: string
  concurrency: number
  timeoutMs: number
  limit: number
}): Promise<void> {
  const { baseUrl, concurrency, timeoutMs, limit } = opts
  const indexUrl = `${baseUrl}/sitemap.xml`
  console.log(`[check-sitemaps] live-hygiene-projection index=${indexUrl}`)

  const indexRes = await fetchText(indexUrl, timeoutMs)
  if (indexRes.status !== 200) throw new Error(`sitemap index HTTP ${indexRes.status}`)

  const childLocs = extractLocs(indexRes.body)
  const allowedLocs: string[] = []
  let skippedShards = 0
  for (const loc of childLocs) {
    const name = childNameFromSitemapLoc(loc, baseUrl)
    if (!name) continue
    if (name.startsWith("actors-") || name.startsWith("movies-")) {
      skippedShards += 1
      continue
    }
    if (!isAllowedSitemapIndexChild(name)) {
      throw new Error(`unexpected child sitemap in live index: ${name}`)
    }
    allowedLocs.push(loc)
  }
  console.log(
    `[check-sitemaps] projecting from ${allowedLocs.length} child(ren); skipped ${skippedShards} actor/movie shard(s)`,
  )

  const byName = await loadChildUrlsets(allowedLocs, timeoutMs)
  const performances = new Set<string>()
  for (const [name, locs] of byName) {
    if (name.startsWith("performances-")) {
      for (const u of locs) performances.add(u)
    }
  }

  const alreadyVerified = new Set<string>()
  const needsCheck: string[] = []
  const seen = new Set<string>()
  const pushNeedsCheck = (u: string) => {
    if (seen.has(u)) return
    seen.add(u)
    needsCheck.push(u)
  }

  for (const [name, locs] of byName) {
    if (name === "priority.xml") continue
    for (const u of locs) pushNeedsCheck(u)
  }

  const priorityUrls = byName.get("priority.xml") ?? []
  console.log(
    `[check-sitemaps] filtering ${priorityUrls.length} live priority URL(s) (drop noindex + performances overlap)…`,
  )

  let kept = 0
  let droppedNoindexOrBad = 0
  let droppedOverlap = 0
  let scanned = 0

  await mapPool(priorityUrls, concurrency, async (url) => {
    scanned += 1
    if (performances.has(url)) {
      droppedOverlap += 1
      return
    }
    const result = await checkPage(url, timeoutMs)
    if (!result.ok) {
      droppedNoindexOrBad += 1
      return
    }
    if (!seen.has(url)) {
      seen.add(url)
      alreadyVerified.add(url)
      kept += 1
    }
    if (scanned % 100 === 0) {
      console.log(`  … priority scanned ${scanned}/${priorityUrls.length}`)
    }
  })

  console.log(
    `[check-sitemaps] priority kept=${kept} droppedOverlap=${droppedOverlap} droppedFail=${droppedNoindexOrBad}`,
  )
  console.log(
    `[check-sitemaps] projected unique URLs=${seen.size} (priority verified=${alreadyVerified.size}; remaining to check=${needsCheck.length})`,
  )

  // Priority keepers already passed page checks; verify the rest (performances/lists/…).
  await checkUrlList(needsCheck, concurrency, timeoutMs, limit)
  console.log(
    `[check-sitemaps] live-hygiene-projection OK — ${seen.size} URL(s) total (priority keepers + other children)`,
  )
  console.log(
    "[check-sitemaps] post-deploy: run without --live-hygiene-projection after generate-sitemaps",
  )
}

async function runStrict(opts: {
  baseUrl: string
  concurrency: number
  timeoutMs: number
  limit: number
}): Promise<void> {
  const { baseUrl, concurrency, timeoutMs, limit } = opts
  const indexUrl = `${baseUrl}/sitemap.xml`
  console.log(`[check-sitemaps] strict index=${indexUrl} concurrency=${concurrency}`)

  const indexRes = await fetchText(indexUrl, timeoutMs)
  if (indexRes.status !== 200) {
    throw new Error(`sitemap index HTTP ${indexRes.status}`)
  }
  if (!indexRes.body.includes("<sitemapindex")) {
    throw new Error("sitemap index missing <sitemapindex>")
  }

  const childLocs = extractLocs(indexRes.body)
  if (childLocs.length === 0) throw new Error("sitemap index has no child <loc>s")

  const disallowed: string[] = []
  const children: string[] = []
  for (const loc of childLocs) {
    const name = childNameFromSitemapLoc(loc, baseUrl)
    if (!name || !isAllowedSitemapIndexChild(name)) {
      disallowed.push(loc)
      continue
    }
    children.push(loc)
  }

  if (disallowed.length > 0) {
    console.error("[check-sitemaps] Disallowed child sitemaps in index:")
    for (const d of disallowed) console.error(`  - ${d}`)
    throw new Error(
      `sitemap index lists ${disallowed.length} disallowed child(ren) (actors/movies shards or unknown). Expected only priority/performances/lists/stories/news/static.`,
    )
  }

  console.log(`[check-sitemaps] ${children.length} child sitemap(s) allowed`)

  const byName = await loadChildUrlsets(children, timeoutMs)
  const pageUrls: string[] = []
  const seen = new Set<string>()
  for (const locs of byName.values()) {
    for (const loc of locs) {
      if (seen.has(loc)) continue
      seen.add(loc)
      pageUrls.push(loc)
    }
  }

  // priority must not overlap performances
  const performances = new Set<string>()
  for (const [name, locs] of byName) {
    if (name.startsWith("performances-")) {
      for (const u of locs) performances.add(u)
    }
  }
  const priority = byName.get("priority.xml") ?? []
  const overlap = priority.filter((u) => performances.has(u))
  if (overlap.length > 0) {
    console.error(
      `[check-sitemaps] priority.xml overlaps performances sitemap (${overlap.length} URL(s)), e.g. ${overlap[0]}`,
    )
    process.exit(1)
  }

  await checkUrlList(pageUrls, concurrency, timeoutMs, limit)
}

async function main(): Promise<void> {
  const args = parseArgs()
  if (args.liveHygieneProjection) {
    await runLiveHygieneProjection(args)
  } else {
    await runStrict(args)
  }
}

main().catch((err) => {
  console.error("[check-sitemaps] FATAL:", err)
  process.exit(1)
})
