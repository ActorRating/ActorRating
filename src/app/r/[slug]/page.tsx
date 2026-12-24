export const revalidate = 60

import { TWITTER_CREATOR } from "@/lib/seo/social"
import { prisma } from '@/lib/prisma'
import { scorecardImagePath, scorecardImageUrl, scorecardOgImageMeta, scorecardDownloadName } from '@/lib/share/cardUrls'
import { ShareSaveCard } from '@/components/share/ShareSaveCard'

async function getDataUncached(slug: string) {
  const rating = await prisma.rating.findFirst({
    where: { OR: [{ slug }, { id: slug }] },
    include: {
      actor: true,
      movie: true,
      shareImage: true,
    },
  })
  if (!rating) return null
  const ogUrl = scorecardImageUrl({ ratingId: slug, size: "og" })
  const portraitUrl = scorecardImageUrl({ ratingId: slug, size: "portrait" })
  const storyUrl = scorecardImageUrl({ ratingId: slug, size: "story" })
  return { rating, ogUrl, portraitUrl, storyUrl }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getDataUncached(slug)
  if (!data) {
    return {
      title: "Performance Rating",
      description: "View acting performance ratings on ActorRating.",
    }
  }
  const { rating } = data
  const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://actorrating.com'
  const title = `${rating.actor.name} in ${rating.movie.title}`
  const description = `See the full performance breakdown and community rating. Rate it yourself in seconds.`
  const pageUrl = `${base}/r/${slug}`
  const ogImage = scorecardOgImageMeta(
    { ratingId: slug },
    `ActorRating: ${rating.actor.name} as ${rating.roleName || ""} — ${Math.round(rating.shareScore ?? rating.weightedScore)}/100`,
  )
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: pageUrl },
    openGraph: {
      images: [ogImage],
      type: 'website',
      url: pageUrl,
    },
    twitter: { card: 'summary_large_image', creator: TWITTER_CREATOR, images: [ogImage.url] },
  }
}

export default async function RatingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getDataUncached(slug)
  if (!data) return <div className="p-6">Rating not found</div>
  const { rating } = data
  const portraitUrl = scorecardImagePath({ ratingId: slug, size: "portrait" })
  const pageUrl = `${process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, '') || 'https://actorrating.com'}/r/${slug}`
  const score10 = ((rating.shareScore ?? rating.weightedScore) / 10).toFixed(1)

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 py-10 text-white">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#FFD700]/80">Performance scorecard</p>
      <h1 className="text-3xl font-semibold tracking-tight">{rating.actor.name} in {rating.movie.title}</h1>
      <p className="text-sm text-zinc-400">
        {rating.roleName ? `as ${rating.roleName} · ` : ""}
        {score10}/10
      </p>
      <ShareSaveCard
        pngUrl={portraitUrl}
        filename={scorecardDownloadName(rating.actor.slug, rating.movie.slug)}
        pageUrl={pageUrl}
        title={`${rating.actor.name} in ${rating.movie.title}`}
        text={`I rated ${rating.actor.name} in ${rating.movie.title}${rating.roleName ? ` as ${rating.roleName}` : ""} on ActorRating.com`}
        preview
        analytics={{
          kind: "rating",
          share_url_kind: "r_slug",
          actor_slug: rating.actor.slug,
          movie_slug: rating.movie.slug,
          surface: "share_page",
        }}
      />
    </div>
  )
}

