import { TWITTER_CREATOR } from "@/lib/seo/social"
import type { Metadata } from "next"
import { FaceOffExperience } from "@/components/faceoff/FaceOffExperience"
import { isFaceOffEnabled } from "@/lib/faceoff/constants"
import { getShare } from "@/lib/faceoff/share"
import { faceoffOgImageMeta } from "@/lib/share/cardUrls"

export const dynamic = "force-dynamic"

type Params = { id: string }

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params
  const canonical = `https://actorrating.com/faceoff/matchup/${id}`
  let title = "Face-Off matchup"
  let description = "Which performance wins? Make your pick on ActorRating."
  const image = faceoffOgImageMeta(id, title)
  try {
    const share = await getShare(id)
    if (share) {
      title = share.mode === "actor"
        ? `${share.left.name} vs ${share.right.name}`
        : `${share.left.name} vs ${share.right.name}`
      description = share.mode === "performance"
        ? `Which performance wins: ${share.left.name}${share.left.filmTitle ? ` in ${share.left.filmTitle}` : ""} or ${share.right.name}${share.right.filmTitle ? ` in ${share.right.filmTitle}` : ""}?`
        : `Who wins: ${share.left.name} or ${share.right.name}?`
      image.alt = title
    }
  } catch {
    /* Metadata still points at the branded Face-Off PNG. */
  }
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      creator: TWITTER_CREATOR,
      title,
      description,
      images: [image.url],
    },
  }
}

export default async function SharedMatchupPage({ params }: { params: Promise<Params> }) {
  const { id } = await params
  if (!isFaceOffEnabled()) {
    return (
      <main className="min-h-[70vh] bg-black px-6 py-24 text-center text-white">
        <h1 className="text-4xl">Face-Off is turned off</h1>
      </main>
    )
  }
  return <FaceOffExperience shareId={id} />
}
