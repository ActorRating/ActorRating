import Link from "next/link"

/**
 * Visible SSR internal link to a best-performances hub.
 * Parent only renders this when the slug is hub-enabled (DB threshold or override).
 */
export default function MovieHubCrawlLink({ slug }: { slug: string }) {
  const href = `/movies/${slug}/best-performances`

  return (
    <p className="mx-auto max-w-3xl px-4 py-3 text-center text-sm leading-relaxed text-zinc-300 sm:px-6">
      <Link href={href} className="text-[#FFD700] underline-offset-2 hover:underline">
        See the community ranking of performances in this film
      </Link>
    </p>
  )
}
