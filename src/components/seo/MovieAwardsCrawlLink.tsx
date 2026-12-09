import Link from "next/link"

/**
 * Visible SSR link from awards-season film pages into /awards hubs.
 * Parent passes hrefs that exist after the awards hubs PR merges.
 */
export default function MovieAwardsCrawlLink({
  filmTitle,
}: {
  filmTitle: string
}) {
  return (
    <p className="mx-auto max-w-3xl px-4 pb-3 text-center text-sm leading-relaxed text-zinc-400 sm:px-6">
      See {filmTitle} acting nominations on{" "}
      <Link
        href="/awards/golden-globes-2027"
        className="text-[#FFD700] underline-offset-2 hover:underline"
      >
        Golden Globes 2027
      </Link>
      {" · "}
      <Link
        href="/awards/critics-choice-2027"
        className="text-[#FFD700] underline-offset-2 hover:underline"
      >
        Critics Choice 2027
      </Link>
      {" · "}
      <Link href="/awards" className="text-zinc-300 underline-offset-2 hover:underline">
        all awards
      </Link>
    </p>
  )
}
