/**
 * Awards-nominee allowlist for /rate indexability (SEO spec item 2).
 *
 * Global rule stays ≥3 signed-in ratings. Pairs on this list may index at ≥1
 * signed-in rating **and** ≥800 chars of published editorial
 * ({@link MIN_SSR_UNIQUE_TEXT_CHARS_FOR_INDEX}).
 *
 * Derived from 2027 Globes + Critics Choice official nominee lists (see
 * awards hubs PR / goldenglobes.com + criticschoice.com citations). Keep this
 * list small (~6–15 pages), not a backdoor to lower the global threshold.
 */

export type NomineeAllowlistEntry = {
  actorSlug: string
  movieSlug: string
  actorName: string
  filmTitle: string
  /** Awards hub paths that cite this nomination (for SSR backlinks). */
  awardsHubPaths: readonly string[]
  nominationLine: string
}

export const NOMINEE_ALLOWLIST: readonly NomineeAllowlistEntry[] = [
  {
    actorSlug: "samantha-morton",
    movieSlug: "the-odyssey-2026",
    actorName: "Samantha Morton",
    filmTitle: "The Odyssey",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for supporting actress (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "john-leguizamo",
    movieSlug: "the-odyssey-2026",
    actorName: "John Leguizamo",
    filmTitle: "The Odyssey",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for supporting actor (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "anne-hathaway",
    movieSlug: "the-odyssey-2026",
    actorName: "Anne Hathaway",
    filmTitle: "The Odyssey",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for supporting actress (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "matt-damon",
    movieSlug: "the-odyssey-2026",
    actorName: "Matt Damon",
    filmTitle: "The Odyssey",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for best actor — drama / Best Actor (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "robert-pattinson",
    movieSlug: "the-odyssey-2026",
    actorName: "Robert Pattinson",
    filmTitle: "The Odyssey",
    awardsHubPaths: ["/awards/critics-choice-2027"],
    nominationLine: "Nominated for Best Supporting Actor (Critics Choice 2027).",
  },
  {
    actorSlug: "ryan-gosling",
    movieSlug: "project-hail-mary-2026",
    actorName: "Ryan Gosling",
    filmTitle: "Project Hail Mary",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for best actor — musical/comedy / Best Actor (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "inde-navarrette",
    movieSlug: "obsession-2026",
    actorName: "Inde Navarrette",
    filmTitle: "Obsession",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for best actress — musical/comedy / Best Actress (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "julianne-moore",
    movieSlug: "the-debut-2026",
    actorName: "Julianne Moore",
    filmTitle: "The Debut",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for best actress — musical/comedy / Best Actress (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "john-malkovich",
    movieSlug: "wild-horse-nine-2026",
    actorName: "John Malkovich",
    filmTitle: "Wild Horse Nine",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for best actor — musical/comedy / Best Actor (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "olivia-wilde",
    movieSlug: "the-invite-2026",
    actorName: "Olivia Wilde",
    filmTitle: "The Invite",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for best actress — musical/comedy / Best Actress (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "seth-rogen",
    movieSlug: "the-invite-2026",
    actorName: "Seth Rogen",
    filmTitle: "The Invite",
    awardsHubPaths: ["/awards/golden-globes-2027"],
    nominationLine:
      "Nominated for best actor — musical/comedy (Golden Globes 2027).",
  },
  {
    actorSlug: "emily-blunt",
    movieSlug: "disclosure-day-2026",
    actorName: "Emily Blunt",
    filmTitle: "Disclosure Day",
    awardsHubPaths: ["/awards/golden-globes-2027", "/awards/critics-choice-2027"],
    nominationLine:
      "Nominated for best actress — drama / Best Actress (Golden Globes 2027, Critics Choice 2027).",
  },
  {
    actorSlug: "zendaya",
    movieSlug: "the-drama-2026",
    actorName: "Zendaya",
    filmTitle: "The Drama",
    awardsHubPaths: ["/awards/golden-globes-2027"],
    nominationLine:
      "Nominated for best actress — musical/comedy (Golden Globes 2027).",
  },
] as const

const KEYS = new Set(
  NOMINEE_ALLOWLIST.map((e) => `${e.movieSlug}::${e.actorSlug}`),
)

export function nomineeAllowlistKey(movieSlug: string, actorSlug: string): string {
  return `${movieSlug}::${actorSlug}`
}

export function isAwardsNomineeAllowlisted(
  movieSlug: string | null | undefined,
  actorSlug: string | null | undefined,
): boolean {
  if (!movieSlug?.trim() || !actorSlug?.trim()) return false
  return KEYS.has(nomineeAllowlistKey(movieSlug.trim(), actorSlug.trim()))
}

export function getNomineeAllowlistEntry(
  movieSlug: string | null | undefined,
  actorSlug: string | null | undefined,
): NomineeAllowlistEntry | null {
  if (!movieSlug?.trim() || !actorSlug?.trim()) return null
  return (
    NOMINEE_ALLOWLIST.find(
      (e) => e.movieSlug === movieSlug.trim() && e.actorSlug === actorSlug.trim(),
    ) ?? null
  )
}
