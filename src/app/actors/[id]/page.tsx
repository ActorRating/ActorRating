/**
 * Actor page: /actors/[id]
 * Prefetch actor data on the server via Prisma (no self-HTTP) for crawlable HTML.
 */

export const revalidate = 21600

import { notFound } from 'next/navigation'
import { withIsoDates } from '@/lib/dateUtils'
import {
  ACTOR_CRAWL_SHELL_LIMIT,
  buildActorCrawlShellEntries,
  loadActorPageData,
} from '@/lib/actor-page-data'
import {
  findHubPathInFilmography,
  loadEnabledHubSlugSet,
} from '@/lib/movie-best-performances/hub-allowlist'
import { prisma } from '@/lib/prisma'
import ActorPageClient from './ActorPageClient'
import ActorPageCrawlShell from '@/components/seo/ActorPageCrawlShell'
import { breadcrumbJsonLd } from '@/lib/seo/breadcrumb-jsonld'
import { buildActorJsonLd } from '@/lib/seo/actor-jsonld'

/**
 * Without generateStaticParams a dynamic route is never put in Next's ISR manifest,
 * so `revalidate` is ignored and every request is rendered with
 * `Cache-Control: no-store`. Returning [] prerenders nothing at build time but
 * enables on-demand ISR (first hit renders, then served from cache until revalidate).
 */
export function generateStaticParams() {
  return []
}

export default async function ActorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  // Legacy UUID URLs keep the soft-410 client message (HTTP 200) for compatibility.
  if (isUUID) return <ActorPageClient />

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
  // Do not catch DB errors into an empty shell — let Next retry / error instead of
  // returning a thin 200 that Google can index.
  const data = await loadActorPageData(id)
  if (!data || !('performances' in data)) {
    notFound()
  }

  const jsonLd = buildActorJsonLd(data, baseUrl)
  const crumbs = breadcrumbJsonLd(baseUrl, [
    { name: 'Home', path: '/' },
    { name: data.name, path: `/actors/${data.slug || data.id}` },
  ])
  const initialActor = withIsoDates({ ...data })
  const initialPerformances = data.performances.map((p) => withIsoDates({ ...p }))
  const crawlEntries = buildActorCrawlShellEntries(data, data.performances, ACTOR_CRAWL_SHELL_LIMIT)
  // Resolve enabled hubs once, then scan already-loaded filmography (no per-movie queries).
  const enabledHubs = await loadEnabledHubSlugSet(prisma)
  const hubPath = findHubPathInFilmography(
    data.performances.map((p) => ({ slug: p.movie?.slug ?? null })),
    enabledHubs,
  )

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }}
      />
      <ActorPageClient
        initialActor={initialActor}
        initialPerformances={initialPerformances}
      />
      <ActorPageCrawlShell
        actorName={data.name}
        intro={data.bio}
        totalRatingCount={data.totalRatingCount}
        entries={crawlEntries}
        cappedFrom={data.performances.length}
        hubPath={hubPath}
      />
    </>
  )
}
