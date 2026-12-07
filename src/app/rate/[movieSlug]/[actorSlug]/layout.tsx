import { Metadata } from "next"
import { breadcrumbJsonLd } from "@/lib/seo/breadcrumb-jsonld"
import { generateRatePageMetadata } from "@/lib/rate-page-metadata"

type Props = {
  params: Promise<{ movieSlug: string; actorSlug: string }>
  children: React.ReactNode
}

async function fetchActorAndMovie(actorSlug: string, movieSlug: string) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"

    const [actorResponse, movieResponse] = await Promise.all([
      fetch(`${baseUrl}/api/actors/${actorSlug}`, {
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
      }),
      fetch(`${baseUrl}/api/movies/${movieSlug}`, {
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
      }),
    ])

    if (!actorResponse.ok || !movieResponse.ok) {
      return null
    }

    const [actor, movie] = await Promise.all([actorResponse.json(), movieResponse.json()])

    return { actor, movie }
  } catch (error) {
    console.error("Error fetching actor/movie data for rate layout JSON-LD:", error)
    return null
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { actorSlug, movieSlug } = await params
  return generateRatePageMetadata(movieSlug, actorSlug)
}

/**
 * Rate pages rate an acting performance, not the film.
 * Do not attach AggregateRating to the Movie node here — a performance
 * community score is not the film's rating. Movie AggregateRating belongs
 * only on /movies/[slug] (and only when n >= MIN_AGGREGATE_RATING_COUNT
 * signed-in community ratings matching visible copy).
 */
export default async function RateLayout({ params, children }: Props) {
  const { actorSlug, movieSlug } = await params
  const data = await fetchActorAndMovie(actorSlug, movieSlug)

  // When actor/movie missing, the page Server Component calls notFound(); layout still wraps children.
  if (!data) {
    return <>{children}</>
  }

  const canonMovieSeg = data.movie.slug ?? data.movie.id
  const canonActorSeg = data.actor.slug ?? data.actor.id

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://actorrating.com"
  const base = baseUrl.replace(/\/$/, "")
  const pageUrl = `${base}/rate/${canonMovieSeg}/${canonActorSeg}`

  const graph: Array<Record<string, unknown>> = [
    {
      "@type": "Person",
      name: data.actor.name,
      url: `${base}/actors/${canonActorSeg}`,
    },
    {
      "@type": "Movie",
      "@id": pageUrl,
      name: data.movie.title,
      url: `${base}/movies/${canonMovieSeg}`,
      ...(data.movie.year && { datePublished: data.movie.year.toString() }),
      actor: {
        "@type": "Person",
        name: data.actor.name,
        url: `${base}/actors/${canonActorSeg}`,
      },
    },
  ]

  const breadcrumbs = breadcrumbJsonLd(base, [
    { name: "Home", path: "/" },
    { name: data.movie.title, path: `/movies/${canonMovieSeg}` },
    { name: data.actor.name, path: `/rate/${canonMovieSeg}/${canonActorSeg}` },
  ])

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": graph,
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
      {children}
    </>
  )
}
