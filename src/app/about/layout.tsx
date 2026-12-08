import type { Metadata } from "next"
import { pageSocial } from "@/lib/seo/social"
import {
  formatCatalogSizePhrase,
  getCatalogSizeStats,
} from "@/lib/seo/catalog-size"

const TITLE = "What Is ActorRating? — How Acting Performances Are Rated"
const URL = "https://actorrating.com/about"
const FALLBACK_DESCRIPTION =
  "ActorRating: rate acting performances with a quick single-slider or 5 criteria. Here's how it works."

export async function generateMetadata(): Promise<Metadata> {
  let description = FALLBACK_DESCRIPTION
  try {
    description = `${formatCatalogSizePhrase(await getCatalogSizeStats())}. Quick single-slider or 5-criteria ratings. Here's how it works.`
  } catch {
    /* soft fallback without catalog counts */
  }

  return {
    title: { absolute: TITLE },
    description,
    robots: "index, follow",
    alternates: {
      canonical: URL,
    },
    ...pageSocial({ title: TITLE, description, url: URL }),
  }
}

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
