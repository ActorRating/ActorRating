export const revalidate = 3600

import { NextRequest, NextResponse } from 'next/server'
import * as fs from 'fs'
import * as path from 'path'
import { loadAllStoriesAsync, loadAllNewsAsync } from '@/lib/editorial/load-editorial'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://actorrating.com'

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
 * Revalidates every hour to include new daily stories and content.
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

  try {
    let content: string

    // Generate editorial sitemaps dynamically from the same sources as live pages
    if (filename === 'stories.xml') {
      content = await generateStoriesSitemap()
    } else if (filename === 'news.xml') {
      content = await generateNewsSitemap()
    } else if (filename === 'lists.xml') {
      content = generateListsSitemap()
    } else {
      // Fall back to pre-generated files for other sitemaps (actors, movies, performances)
      const filePath = path.join(process.cwd(), 'public', 'sitemaps', filename)
      content = fs.readFileSync(filePath, 'utf-8')
    }

    return new NextResponse(content, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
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
