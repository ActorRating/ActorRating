export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import * as fs from 'fs'
import * as path from 'path'
import { loadAllStoriesAsync, loadAllNewsAsync } from '@/lib/editorial/load-editorial'
import { isLegacyActorMovieSitemapShard } from '@/lib/seo/legacy-sitemap-shards'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://actorrating.com'

/** Live editorial sitemaps: short CDN TTL so new daily stories appear without a redeploy. */
const LIVE_SITEMAP_CACHE =
  'public, max-age=0, s-maxage=60, must-revalidate'
/** Pre-generated actor/movie/performance chunks: longer CDN cache is fine. */
const STATIC_SITEMAP_CACHE =
  'public, s-maxage=3600, stale-while-revalidate=86400'

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function buildUrlsetXml(urls: Array<{ url: string; lastModified: Date; changeFrequency: string; priority: number }>): string {
  const inner = urls
    .map((u) => {
      const lastmod = u.lastModified.toISOString().split('T')[0]
      return `  <url>
    <loc>${escapeXml(u.url)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${u.changeFrequency}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${inner}
</urlset>`
}

async function generateStoriesSitemap(): Promise<string> {
  const stories = await loadAllStoriesAsync()
  const urls = stories.map((story) => ({
    url: `${BASE_URL}/stories/${story.slug}`,
    lastModified: story.fileMtime,
    changeFrequency: 'monthly' as const,
    priority: 0.8,
  }))
  return buildUrlsetXml(urls)
}

async function generateNewsSitemap(): Promise<string> {
  const news = await loadAllNewsAsync()
  const urls = news.map((item) => ({
    url: `${BASE_URL}/news/${item.slug}`,
    lastModified: item.fileMtime,
    changeFrequency: 'weekly' as const,
    priority: 0.75,
  }))
  return buildUrlsetXml(urls)
}

function generateListsSitemap(): string {
  const listsDir = path.join(process.cwd(), 'content', 'lists')
  const urls: Array<{ url: string; lastModified: Date; changeFrequency: string; priority: number }> = []

  if (!fs.existsSync(listsDir)) {
    return buildUrlsetXml([])
  }

  const files = fs.readdirSync(listsDir).filter((f) => f.endsWith('.md') && !f.startsWith('_'))
  for (const file of files) {
    const slug = file.replace(/\.md$/, '')
    const full = path.join(listsDir, file)
    const raw = fs.readFileSync(full, 'utf-8')
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    let lastModified = fs.statSync(full).mtime
    if (match) {
      const pub = match[1].match(/^publishedAt:\s*['"]?([^\s'"]+)/m)
      if (pub?.[1]) {
        const d = new Date(pub[1])
        if (!Number.isNaN(d.getTime())) lastModified = d
      }
    }
    urls.push({
      url: `${BASE_URL}/lists/${slug}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.85,
    })
  }
  return buildUrlsetXml(urls)
}

/**
 * Dynamically serves sitemap XML files:
 * - stories.xml, news.xml: generated from same sources as live pages (filesystem + DB)
 * - lists.xml: generated from content/lists/*.md
 * - Other sitemaps: served from pre-generated files in /public/sitemaps/
 *
 * force-dynamic: Coolify/self-hosted Next does not reliably time-revalidate ISR route
 * handlers, so `revalidate = 3600` left stories.xml frozen at deploy until restart.
 *
 * Critical: generate-sitemaps must NOT write stories.xml / news.xml / lists.xml under
 * public/sitemaps/. Next serves public/ before this App Router handler, so a static
 * copy from the last cron/boot run would shadow this route and omit newly published
 * SiteEditorial dailies until the next generate-sitemaps (or redeploy).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> },
) {
  const { slug } = await params
  const filename = slug.join('/')

  // Safety: only allow simple XML filenames, no path traversal.
  if (!/^[\w-]+\.xml$/.test(filename)) {
    return new NextResponse('Not found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  // Legacy bulk shards (~48k URLs): permanently gone. Middleware also 410s these
  // so public/ copies cannot shadow this handler.
  if (isLegacyActorMovieSitemapShard(filename)) {
    return new NextResponse('Gone', {
      status: 410,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=0, s-maxage=86400',
      },
    })
  }

  try {
    let content: string
    let cacheControl = STATIC_SITEMAP_CACHE

    // Generate editorial sitemaps dynamically from the same sources as live pages
    if (filename === 'stories.xml') {
      content = await generateStoriesSitemap()
      cacheControl = LIVE_SITEMAP_CACHE
    } else if (filename === 'news.xml') {
      content = await generateNewsSitemap()
      cacheControl = LIVE_SITEMAP_CACHE
    } else if (filename === 'lists.xml') {
      content = generateListsSitemap()
      cacheControl = LIVE_SITEMAP_CACHE
    } else {
      // Fall back to pre-generated files for other sitemaps (actors, movies, performances)
      const filePath = path.join(process.cwd(), 'public', 'sitemaps', filename)
      content = fs.readFileSync(filePath, 'utf-8')
    }

    return new NextResponse(content, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': cacheControl,
      },
    })
  } catch (err) {
    console.error(`[sitemap] Error generating ${filename}:`, err)
    return new NextResponse('Sitemap not found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
}
