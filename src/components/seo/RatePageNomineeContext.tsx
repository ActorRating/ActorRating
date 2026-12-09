import Link from "next/link"
import type { NomineeAllowlistEntry } from "@/lib/awards/nominee-allowlist"

/**
 * Unique-content blocks for awards-nominee rate pages: nomination line,
 * film link, awards hub backlinks, optional best-performances hub.
 * Reuses the “awards + hub link” idea from closed PR #57 without its
 * global index-gate change.
 */
export function RatePageNomineeContext({
  entry,
  character,
  hubPath,
}: {
  entry: NomineeAllowlistEntry
  character?: string | null
  hubPath?: string | null
}) {
  return (
    <aside className="mx-auto max-w-3xl px-4 sm:px-6 py-6 border-y border-white/10 text-sm text-zinc-400 space-y-3">
      <p className="text-zinc-300 leading-relaxed">
        {character?.trim() ? (
          <>
            <span className="text-white font-medium">{entry.actorName}</span>
            {" as "}
            <span className="text-white/90">{character.trim()}</span>
            {" in "}
          </>
        ) : (
          <>
            <span className="text-white font-medium">{entry.actorName}</span>
            {" in "}
          </>
        )}
        <Link
          href={`/movies/${entry.movieSlug}`}
          className="text-[#FFD700] underline-offset-2 hover:underline"
        >
          {entry.filmTitle}
        </Link>
        . {entry.nominationLine}
      </p>
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        {entry.awardsHubPaths.map((href) => (
          <Link
            key={href}
            href={href}
            className="text-[#FFD700]/80 hover:text-[#FFD700] underline-offset-2 hover:underline"
          >
            {href.includes("golden-globes")
              ? "Golden Globes hub"
              : href.includes("critics-choice")
                ? "Critics Choice hub"
                : "Awards hub"}
          </Link>
        ))}
        {hubPath ? (
          <Link
            href={hubPath}
            className="text-zinc-300 hover:text-[#FFD700] underline-offset-2 hover:underline"
          >
            All performances in this film
          </Link>
        ) : null}
      </p>
    </aside>
  )
}
