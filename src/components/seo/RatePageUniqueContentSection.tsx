import Link from "next/link"
import type { RatePageUniqueContent } from "@/lib/rate-page-unique-content"
import { directorHref } from "@/lib/rate-page-unique-content"

/**
 * Crawlable unique-content blocks for major-role rate pages.
 * Only renders subsections when backed by real data (no empty shells).
 */
export default function RatePageUniqueContentSection({
  actorName,
  content,
}: {
  actorName: string
  content: RatePageUniqueContent
}) {
  const directorLink = directorHref(content.film.director)
  const hasAwards = content.awards.length > 0
  const hasOtherRoles = content.otherRatedRoles.length > 0
  const hasHub = content.bestPerformancesHub != null

  if (!content.character && !hasAwards && !hasOtherRoles && !hasHub) {
    // Film + role still appear in RatePageCrawlShell; skip duplicate empty block.
    return null
  }

  return (
    <section
      aria-label="Performance details"
      className="mx-auto mt-8 w-full max-w-[900px] space-y-8 px-3 sm:px-6"
    >
      <div className="space-y-1 border-t border-white/[0.06] pt-8">
        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">
          On this page
        </p>
        <h2 className="text-lg font-semibold text-zinc-100 sm:text-xl">
          Role, film, and related performances
        </h2>
      </div>

      {(content.character || content.film) && (
        <div className="space-y-2 text-sm leading-relaxed text-zinc-400">
          {content.character ? (
            <p>
              <span className="text-zinc-500">Role · </span>
              <span className="text-zinc-200">
                {actorName} as {content.character}
              </span>
            </p>
          ) : null}
          <p>
            <span className="text-zinc-500">Film · </span>
            <Link
              href={content.film.href}
              className="text-zinc-200 transition hover:text-[#FFD700]"
            >
              {content.film.title} ({content.film.year})
            </Link>
            {content.film.director ? (
              <>
                {" · "}
                {directorLink ? (
                  <Link
                    href={directorLink}
                    className="text-zinc-300 transition hover:text-[#FFD700]"
                  >
                    {content.film.director}
                  </Link>
                ) : (
                  <span className="text-zinc-300">{content.film.director}</span>
                )}
              </>
            ) : null}
          </p>
        </div>
      )}

      {hasAwards ? (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-white">Awards &amp; nominations</h3>
          <ul className="space-y-2">
            {content.awards.map((a) => (
              <li
                key={`${a.award}-${a.category}-${a.year ?? ""}-${a.kind}`}
                className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm"
              >
                <span className="font-medium text-zinc-100">
                  {a.kind === "won" ? "Won" : "Nominated"} · {a.category}
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500">
                  {a.award}
                  {a.year != null ? ` (${a.year})` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {hasOtherRoles ? (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-white">
            Other rated roles by {actorName}
          </h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {content.otherRatedRoles.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="block rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 transition hover:border-[#FFD700]/40 hover:bg-white/[0.05]"
                >
                  <span className="block text-sm font-medium text-zinc-100">
                    {item.label}
                  </span>
                  {item.subtitle ? (
                    <span className="mt-0.5 block text-xs text-zinc-500">
                      {item.subtitle}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {hasHub && content.bestPerformancesHub ? (
        <div className="space-y-2">
          <h3 className="text-base font-semibold text-white">Film performances hub</h3>
          <Link
            href={content.bestPerformancesHub.href}
            className="inline-flex text-sm font-medium text-[#FFD700] hover:underline"
          >
            {content.bestPerformancesHub.label}
            {content.bestPerformancesHub.subtitle
              ? ` — ${content.bestPerformancesHub.subtitle}`
              : ""}
          </Link>
        </div>
      ) : null}
    </section>
  )
}
