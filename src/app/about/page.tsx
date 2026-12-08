// Server Component: content is rendered on the server for fast first paint.
// Only HomeLayout (navbar/footer) is client-side.
import { HomeLayout } from "@/components/layout"
import { AboutContent } from "./AboutContent"
import {
  formatCatalogSizePhrase,
  getCatalogSizeStats,
} from "@/lib/seo/catalog-size"

export default async function AboutPage() {
  let aboutDescription =
    "ActorRating: rate acting performances with a quick slider or 5 criteria. We evaluate acting performances, not overall films."
  try {
    aboutDescription = `${formatCatalogSizePhrase(await getCatalogSizeStats())}. Rate with a quick slider or 5 criteria. We evaluate acting performances, not overall films.`
  } catch {
    /* soft fallback */
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "About ActorRating",
    url: "https://actorrating.com/about",
    description: aboutDescription,
    publisher: {
      "@type": "Organization",
      name: "ActorRating",
      url: "https://actorrating.com",
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeLayout>
        <AboutContent />
      </HomeLayout>
    </>
  )
}
