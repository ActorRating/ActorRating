/**
 * @jest-environment node
 */

import fs from "fs"
import path from "path"
import {
  listPriorityStaticSitemapPaths,
  listSitemapIndexFilenames,
  maxLastmodFromUrlsetXml,
  resolveSitemapIndexLastmod,
} from "@/lib/seo/priority-sitemap"

const REPO = path.join(__dirname, "..", "..", "..", "..")
const SITEMAP_ROUTE = path.join(REPO, "src", "app", "sitemap.xml", "route.ts")
const SITEMAPS_CATCHALL = path.join(REPO, "src", "app", "sitemaps", "[...slug]", "route.ts")
const GENERATE_SCRIPT = path.join(REPO, "scripts", "generate-sitemaps.ts")
const SITE_JOURNAL = path.join(REPO, "src", "lib", "editorial", "daily-site-journal.ts")

describe("priority sitemap helpers", () => {
  it("includes home, methodology, discover, craft, and Odyssey hub", () => {
    const paths = listPriorityStaticSitemapPaths().map((e) => e.path)
    expect(paths).toContain("/")
    expect(paths).toContain("/methodology")
    expect(paths).toContain("/stats")
    expect(paths).toContain("/discover")
    expect(paths).toContain("/craft/emotional-range")
    expect(paths).toContain("/movies/the-odyssey-2026/best-performances")
    expect(paths).not.toContain("/privacy")
    expect(paths).not.toContain("/about")
  })

  it("orders index: priority → performances → lists → stories → news → static (no actor/movie shards)", () => {
    const names = listSitemapIndexFilenames({
      prioritySitemapCount: 1,
      performanceSitemapCount: 1,
      listSitemapCount: 1,
      storySitemapCount: 1,
      newsSitemapCount: 1,
      actorSitemapCount: 2,
      movieSitemapCount: 2,
    })
    expect(names[0]).toBe("priority.xml")
    expect(names).toEqual([
      "priority.xml",
      "performances-1.xml",
      "lists.xml",
      "stories.xml",
      "news.xml",
      "static.xml",
    ])
    expect(names.some((n) => n.startsWith("actors-"))).toBe(false)
    expect(names.some((n) => n.startsWith("movies-"))).toBe(false)
  })

  it("never advertises retired actor/movie shards even if flag is set", () => {
    const names = listSitemapIndexFilenames({
      prioritySitemapCount: 1,
      performanceSitemapCount: 0,
      actorSitemapCount: 1,
      movieSitemapCount: 1,
      advertiseActorMovieShards: true,
    })
    expect(names).toEqual(["priority.xml", "static.xml"])
    expect(names.some((n) => n.startsWith("actors-"))).toBe(false)
    expect(names.some((n) => n.startsWith("movies-"))).toBe(false)
  })

  it("catch-all and middleware retire legacy shards with 410", () => {
    const catchall = fs.readFileSync(SITEMAPS_CATCHALL, "utf-8")
    const middleware = fs.readFileSync(
      path.join(REPO, "middleware.ts"),
      "utf-8",
    )
    const script = fs.readFileSync(GENERATE_SCRIPT, "utf-8")
    expect(catchall).toMatch(/isLegacyActorMovieSitemapShard/)
    expect(catchall).toMatch(/status: 410/)
    expect(middleware).toMatch(/isLegacyActorMovieSitemapPath/)
    expect(middleware).toMatch(/status: 410/)
    expect(script).toMatch(/skipped legacy bulk shards/)
    expect(script).not.toMatch(/ChunkWriter\(outDir, ["']actors["']/)
    expect(script).not.toMatch(/ChunkWriter\(outDir, ["']movies["']/)
  })

  it("reads max lastmod from urlset XML (not generation time)", () => {
    const xml = `<?xml version="1.0"?>
<urlset>
  <url><loc>https://actorrating.com/</loc><lastmod>2024-01-01</lastmod></url>
  <url><loc>https://actorrating.com/a</loc><lastmod>2026-03-15</lastmod></url>
  <url><loc>https://actorrating.com/b</loc><lastmod>2025-12-01</lastmod></url>
</urlset>`
    expect(maxLastmodFromUrlsetXml(xml)).toBe("2026-03-15")
    expect(maxLastmodFromUrlsetXml("<urlset></urlset>")).toBeNull()
  })

  it("prefers per-file sitemapLastmods over generation fallback", () => {
    expect(
      resolveSitemapIndexLastmod("priority.xml", { "priority.xml": "2026-02-01" }, "2026-11-14"),
    ).toBe("2026-02-01")
    expect(resolveSitemapIndexLastmod("priority.xml", {}, "2026-11-14")).toBe("2026-11-14")
  })

  it("sitemap index route and generator mention priority.xml", () => {
    const route = fs.readFileSync(SITEMAP_ROUTE, "utf-8")
    const script = fs.readFileSync(GENERATE_SCRIPT, "utf-8")
    expect(route).toMatch(/priority\.xml/)
    expect(route).toMatch(/listSitemapIndexFilenames/)
    expect(script).toMatch(/generatePriority/)
    expect(script).toMatch(/priority\.xml/)
    expect(script).toMatch(/userId" IS NOT NULL/)
  })

  it("stories/news catch-all is force-dynamic (not hour-long ISR) and publishes revalidate", () => {
    const catchall = fs.readFileSync(SITEMAPS_CATCHALL, "utf-8")
    const index = fs.readFileSync(SITEMAP_ROUTE, "utf-8")
    const journal = fs.readFileSync(SITE_JOURNAL, "utf-8")
    expect(catchall).toMatch(/export const dynamic = ['"]force-dynamic['"]/)
    expect(catchall).not.toMatch(/export const revalidate\s*=/)
    expect(catchall).toMatch(/loadAllStoriesAsync/)
    expect(index).toMatch(/liveEditorialLastmod/)
    expect(journal).toMatch(/revalidatePath\("\/sitemaps\/stories\.xml"\)/)
    expect(journal).toMatch(/revalidatePath\("\/sitemap\.xml"\)/)
  })

  it("generate-sitemaps does not write editorial XML into public/ (would shadow live routes)", () => {
    const script = fs.readFileSync(GENERATE_SCRIPT, "utf-8")
    const catchall = fs.readFileSync(SITEMAPS_CATCHALL, "utf-8")

    // Live evidence: public/sitemaps/stories.xml is served with etag/last-modified
    // and freezes newly published dailies even when the catch-all is force-dynamic.
    expect(script).toMatch(/LIVE_EDITORIAL_SITEMAP_FILES/)
    expect(script).toMatch(/Do NOT write lists\.xml/)
    expect(script).toMatch(/Do NOT write stories\.xml \/ news\.xml/)
    expect(script).not.toMatch(/writeXml\(\s*(?:outDir|_outDir)\s*,\s*["']lists\.xml["']/)
    expect(script).not.toMatch(/writeXml\(\s*(?:outDir|_outDir)\s*,\s*fileName/)
    expect(script).toMatch(
      /must not be written to public\/sitemaps \(shadows live \/sitemaps\//,
    )

    expect(catchall).toMatch(/must NOT write stories\.xml \/ news\.xml \/ lists\.xml/)
    expect(catchall).toMatch(/generateStoriesSitemap|loadAllStoriesAsync/)
  })
})
