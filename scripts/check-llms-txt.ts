/**
 * Verify every concrete https URL listed in llms.txt / llms-full.txt returns HTTP 200.
 *
 * Usage:
 *   npx tsx scripts/check-llms-txt.ts
 *   npx tsx scripts/check-llms-txt.ts --base-url=https://actorrating.com
 *   npx tsx scripts/check-llms-txt.ts --from-files   # parse committed public/ files
 *   npx tsx scripts/check-llms-txt.ts --from-live    # fetch live /llms.txt + /llms-full.txt
 *
 * Default: --from-files (public/llms.txt + public/llms-full.txt).
 * Env: LLMS_CHECK_BASE_URL (default https://actorrating.com)
 */

import * as fs from "fs"
import * as path from "path"
import { extractListedHttpsUrls } from "../src/lib/seo/llms-txt"

const REPO_ROOT = path.join(__dirname, "..")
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
    process.env.LLMS_CHECK_BASE_URL ||
    DEFAULT_BASE
  ).replace(/\/$/, "")
  const concurrency = Math.max(
    1,
    Number(argValue("--concurrency") || process.env.LLMS_CHECK_CONCURRENCY || 8),
  )
  const timeoutMs = Math.max(
    1000,
    Number(argValue("--timeout-ms") || process.env.LLMS_CHECK_TIMEOUT_MS || 20000),
  )
  const fromLive = hasFlag("--from-live")
  const fromFiles = hasFlag("--from-files") || !fromLive
  return { baseUrl, concurrency, timeoutMs, fromLive, fromFiles }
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
        "user-agent": "ActorRating-llms-check/1.0",
        // Prefer HTML: Accept text/markdown would hit agent-markdown negotiation
        // and 404 paths that have no Markdown corpus (discover/stories/news).
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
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
  const results: R[] = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()))
  return results
}

async function loadBodies(args: ReturnType<typeof parseArgs>): Promise<string[]> {
  const bodies: string[] = []
  if (args.fromFiles) {
    const files = [
      path.join(REPO_ROOT, "public", "llms.txt"),
      path.join(REPO_ROOT, "public", "llms-full.txt"),
    ]
    for (const f of files) {
      if (!fs.existsSync(f)) throw new Error(`Missing ${f} — run generate:llms first`)
      bodies.push(fs.readFileSync(f, "utf-8"))
    }
  }
  if (args.fromLive) {
    for (const name of ["llms.txt", "llms-full.txt"]) {
      const url = `${args.baseUrl}/${name}`
      const { status, body } = await fetchText(url, args.timeoutMs)
      if (status !== 200) throw new Error(`Live ${url} returned ${status}`)
      bodies.push(body)
    }
  }
  return bodies
}

async function main() {
  const args = parseArgs()
  const bodies = await loadBodies(args)

  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i]
    if (!/##\s+When to use this\b/i.test(body)) {
      throw new Error(
        `[llms-check] Missing "## When to use this" section (is-agentic agent-instruction) in body[${i}]`,
      )
    }
    if (!/Last updated:\s*\d{4}-\d{2}-\d{2}/.test(body)) {
      throw new Error(`[llms-check] Missing "Last updated: YYYY-MM-DD" in body[${i}]`)
    }
    if (/570\s*K|208\s*K/i.test(body)) {
      throw new Error(`[llms-check] Catalog-size boast detected in body[${i}]`)
    }
  }
  console.log("[llms-check] When-to-use + last-updated + no catalog-size boasts: OK")

  const urls = [...new Set(bodies.flatMap((b) => extractListedHttpsUrls(b)))].sort()

  // Only check URLs on our site (or the configured base host)
  const host = new URL(args.baseUrl).host
  const toCheck = urls.filter((u) => {
    try {
      return new URL(u).host === host
    } catch {
      return false
    }
  })

  console.log(
    `[llms-check] Checking ${toCheck.length} URL(s) on ${host} (concurrency=${args.concurrency})`,
  )

  const results = await mapPool(toCheck, args.concurrency, async (url) => {
    try {
      const { status } = await fetchText(url, args.timeoutMs)
      return { url, status, ok: status === 200 }
    } catch (err) {
      return {
        url,
        status: 0,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  })

  const failures = results.filter((r) => !r.ok)
  for (const r of results) {
    const mark = r.ok ? "OK" : "FAIL"
    console.log(`  [${mark}] ${r.status} ${r.url}${"error" in r && r.error ? ` (${r.error})` : ""}`)
  }

  if (failures.length > 0) {
    console.error(`[llms-check] ${failures.length} URL(s) did not return 200`)
    process.exit(1)
  }
  console.log(`[llms-check] All ${toCheck.length} listed URL(s) returned 200`)
}

main().catch((err) => {
  console.error("[llms-check] FATAL:", err)
  process.exit(1)
})
