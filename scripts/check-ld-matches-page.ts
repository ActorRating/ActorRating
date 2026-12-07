/**
 * Read-only check: rate-page visible community score/count vs JSON-LD.
 *
 * Acceptance:
 * - Sample /rate pages must not put AggregateRating on the Movie node
 *   (a performance score is not the film's rating).
 * - If a Movie AggregateRating is present, ratingValue/ratingCount must equal
 *   the signed-in community numbers in visible SSR copy.
 *
 * Usage:
 *   npx tsx scripts/check-ld-matches-page.ts
 *   npx tsx scripts/check-ld-matches-page.ts --base=https://actorrating.com
 *   npx tsx scripts/check-ld-matches-page.ts --base=http://127.0.0.1:3000 --limit=10
 *   npx tsx scripts/check-ld-matches-page.ts --paths=/rate/taxi-driver-1976/robert-de-niro,/rate/joker-2019/joaquin-phoenix
 */

import { parseArgs } from "node:util"
import { checkRatePageLdMatchesVisible } from "../src/lib/seo/ld-page-match"

const DEFAULT_PATHS = [
  "/rate/taxi-driver-1976/robert-de-niro",
  "/rate/joker-2019/joaquin-phoenix",
  "/rate/the-dark-knight-2008/heath-ledger",
  "/rate/there-will-be-blood-2007/daniel-day-lewis",
  "/rate/whiplash-2014/jk-simmons",
  "/rate/la-la-land-2016/ryan-gosling",
  "/rate/goodfellas-1990/robert-de-niro",
  "/rate/the-godfather-1972/marlon-brando",
  "/rate/parasite-2019/song-kang-ho",
  "/rate/oppenheimer-2023/cillian-murphy",
]

async function sampleRatePathsFromSitemap(
  base: string,
  limit: number,
): Promise<string[]> {
  const root = base.replace(/\/$/, "")
  const indexXml = await (await fetch(`${root}/sitemap.xml`)).text()
  const childLocs = [
    ...indexXml.matchAll(/<loc>([^<]*rate[^<]*\.xml)<\/loc>/gi),
  ].map((m) => m[1]!)
  const paths: string[] = []
  const seen = new Set<string>()
  for (const loc of childLocs) {
    const xml = await (await fetch(loc)).text()
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      try {
        const u = new URL(m[1]!)
        if (!u.pathname.startsWith("/rate/")) continue
        if (seen.has(u.pathname)) continue
        seen.add(u.pathname)
        paths.push(u.pathname)
        if (paths.length >= limit) return paths
      } catch {
        /* skip */
      }
    }
  }
  return paths
}

async function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string", default: "https://actorrating.com" },
      paths: { type: "string" },
      limit: { type: "string", default: "10" },
      "from-sitemap": { type: "boolean", default: false },
    },
  })

  const base = String(values.base || "https://actorrating.com").replace(/\/$/, "")
  const limit = Math.max(1, Number(values.limit) || 10)

  let paths: string[]
  if (values.paths) {
    paths = String(values.paths)
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => (p.startsWith("/") ? p : `/${p}`))
  } else if (values["from-sitemap"]) {
    paths = await sampleRatePathsFromSitemap(base, limit)
    // Always include the known mismatch fixtures when auditing live.
    for (const required of [
      "/rate/taxi-driver-1976/robert-de-niro",
      "/rate/joker-2019/joaquin-phoenix",
    ]) {
      if (!paths.includes(required)) paths.unshift(required)
    }
    paths = paths.slice(0, Math.max(limit, 2))
  } else {
    paths = DEFAULT_PATHS.slice(0, limit)
  }

  const results = []
  for (const path of paths) {
    const url = `${base}${path}`
    let status = 0
    let html = ""
    try {
      const res = await fetch(url, {
        headers: {
          accept: "text/html",
          "user-agent":
            "Mozilla/5.0 (compatible; ActorRatingLdCheck/1.0; +https://actorrating.com)",
        },
        redirect: "follow",
      })
      status = res.status
      html = await res.text()
    } catch (err) {
      results.push({
        ok: false,
        path,
        status: "fetch_error",
        visible: { avg10: null, count: null },
        movieAggregates: [],
        errors: [err instanceof Error ? err.message : String(err)],
      })
      continue
    }

    if (status !== 200) {
      results.push({
        ok: false,
        path,
        status,
        visible: { avg10: null, count: null },
        movieAggregates: [],
        errors: [`HTTP ${status}`],
      })
      continue
    }

    const checked = checkRatePageLdMatchesVisible(path, html)
    results.push({ ...checked, status })
  }

  let failed = 0
  for (const r of results) {
    const mark = r.ok ? "PASS" : "FAIL"
    if (!r.ok) failed += 1
    const vis =
      r.visible.avg10 != null || r.visible.count != null
        ? `visible=${r.visible.avg10 ?? "—"}/${r.visible.count ?? "—"}`
        : "visible=none"
    const ld =
      r.movieAggregates.length === 0
        ? "ldMovieAgg=omitted"
        : `ldMovieAgg=${r.movieAggregates.map((a) => `${a.ratingValue}/${a.ratingCount}`).join(",")}`
    console.log(`${mark}  ${r.path}  ${vis}  ${ld}`)
    for (const e of r.errors) console.log(`       · ${e}`)
  }

  console.log(
    `\n${results.length - failed}/${results.length} ok` +
      (failed ? ` (${failed} failed)` : ""),
  )
  process.exit(failed ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
