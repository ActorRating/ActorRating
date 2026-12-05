export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import * as fs from "fs"
import * as path from "path"
import { loadAllNewsAsync, loadAllStoriesAsync } from "@/lib/editorial/load-editorial"
import {
  listSitemapIndexFilenames,
  maxLastmodFromUrlsetXml,
  resolveSitemapIndexLastmod,
} from "@/lib/seo/priority-sitemap"

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") || "https://actorrating.com"
const SITEMAPS_DIR = path.join(process.cwd(), "public", "sitemaps")

interface Manifest {
  generatedAt: string
  prioritySitemapCount?: number
  actorSitemapCount: number
  movieSitemapCount: number
  performanceSitemapCount: number
  listSitemapCount?: number
  storySitemapCount?: number
  newsSitemapCount?: number
  sitemapLastmods?: Record<string, string>
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

function sitemapEntry(loc: string, lastmod: string): string {
  return `  <sitemap>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </sitemap>`
}

/** Only list chunk files that actually exist on disk (guards stale manifest counts). */
function existingChunkCount(prefix: string, claimed: number): number {
  let n = 0
  for (let i = 1; i <= claimed; i++) {
    if (fs.existsSync(path.join(SITEMAPS_DIR, `${prefix}-${i}.xml`))) n = i
    else break
  }
  return n
}

function toYmd(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** Max publishedAt/fileMtime from the same sources as /sitemaps/stories.xml|news.xml. */
async function liveEditorialLastmod(kind: "story" | "news"): Promise<string | null> {
  try {
    const docs = kind === "story" ? await loadAllStoriesAsync() : await loadAllNewsAsync()
    if (docs.length === 0) return null
    let maxMs = 0
    for (const doc of docs) {
      const ms = Math.max(doc.publishedAt.getTime(), doc.fileMtime.getTime())
      if (ms > maxMs) maxMs = ms
    }
    return toYmd(new Date(maxMs))
  } catch {
    return null
  }
}

/** Max publishedAt/mtime from content/lists — same source as /sitemaps/lists.xml. */
function liveListsLastmod(): string | null {
  const listsDir = path.join(process.cwd(), "content", "lists")
  if (!fs.existsSync(listsDir)) return null
  let maxMs = 0
  const files = fs.readdirSync(listsDir).filter((f) => f.endsWith(".md") && !f.startsWith("_"))
  for (const file of files) {
    const full = path.join(listsDir, file)
    let ms = fs.statSync(full).mtimeMs
    try {
      const raw = fs.readFileSync(full, "utf-8")
      const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
      const pub = match?.[1].match(/^publishedAt:\s*['"]?([^\s'"]+)/m)
      if (pub?.[1]) {
        const d = new Date(pub[1])
        if (!Number.isNaN(d.getTime())) ms = Math.max(ms, d.getTime())
      }
    } catch {
      /* use mtime only */
    }
    if (ms > maxMs) maxMs = ms
  }
  return maxMs > 0 ? toYmd(new Date(maxMs)) : null
}

function lastmodForFile(
  filename: string,
  lastmods: Record<string, string> | undefined,
  fallbackYmd: string,
): string {
  const fromManifest = resolveSitemapIndexLastmod(filename, lastmods, fallbackYmd)
  if (lastmods?.[filename]) return fromManifest

  // Fallback: max URL lastmod inside the child sitemap (real rating/update dates).
  try {
    const xml = fs.readFileSync(path.join(SITEMAPS_DIR, filename), "utf-8")
    const max = maxLastmodFromUrlsetXml(xml)
    if (max) return max
  } catch {
    /* missing file handled by caller */
  }
  return fromManifest
}

export async function GET() {
  const manifestPath = path.join(SITEMAPS_DIR, "_manifest.json")
  let manifest: Manifest = {
    generatedAt: new Date().toISOString(),
    actorSitemapCount: 0,
    movieSitemapCount: 0,
    performanceSitemapCount: 0,
  }

  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as Manifest
  } catch (error) {
    console.warn(
      `[sitemap.xml] Manifest missing or unreadable at ${manifestPath}. Falling back to static sitemap only.`,
      error,
    )
  }

  const today = new Date().toISOString().split("T")[0]
  const genDate = (manifest.generatedAt || new Date().toISOString()).split("T")[0]

  const actorCount = existingChunkCount("actors", manifest.actorSitemapCount || 0)
  const movieCount = existingChunkCount("movies", manifest.movieSitemapCount || 0)
  const performanceCount = existingChunkCount(
    "performances",
    manifest.performanceSitemapCount || 0,
  )

  const priorityExists =
    (manifest.prioritySitemapCount ?? 0) > 0 &&
    fs.existsSync(path.join(SITEMAPS_DIR, "priority.xml"))

  // stories/news/lists are served by the dynamic catch-all route — list them when
  // live content exists (do not require a stale public/sitemaps/*.xml from generate-sitemaps).
  const listsDir = path.join(process.cwd(), "content", "lists")
  const hasLists =
    fs.existsSync(listsDir) &&
    fs.readdirSync(listsDir).some((f) => f.endsWith(".md") && !f.startsWith("_"))
  const [storiesLastmod, newsLastmod, listsLastmod] = await Promise.all([
    liveEditorialLastmod("story"),
    liveEditorialLastmod("news"),
    Promise.resolve(liveListsLastmod()),
  ])

  const filenames = listSitemapIndexFilenames({
    prioritySitemapCount: priorityExists ? 1 : 0,
    actorSitemapCount: actorCount,
    movieSitemapCount: movieCount,
    performanceSitemapCount: performanceCount,
    listSitemapCount: hasLists ? 1 : 0,
    storySitemapCount: storiesLastmod ? 1 : 0,
    newsSitemapCount: newsLastmod ? 1 : 0,
  }).filter((name) => {
    if (name === "static.xml") {
      return fs.existsSync(path.join(SITEMAPS_DIR, "static.xml"))
    }
    return true
  })

  const liveLastmods: Record<string, string | null> = {
    "stories.xml": storiesLastmod,
    "news.xml": newsLastmod,
    "lists.xml": listsLastmod,
  }

  const entries: string[] = filenames.map((name) =>
    sitemapEntry(
      `${BASE_URL}/sitemaps/${name}`,
      liveLastmods[name] ?? lastmodForFile(name, manifest.sitemapLastmods, genDate),
    ),
  )

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</sitemapindex>`

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml",
      // Short CDN TTL so rebuilds that shrink chunk counts don't advertise missing files for hours.
      "Cache-Control": "public, max-age=0, s-maxage=300, must-revalidate",
      ETag: `"${manifest.generatedAt || today}"`,
    },
  })
}
