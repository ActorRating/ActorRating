/**
 * Known /movies/[slug] mappings for 2026 awards films already on ActorRating
 * (or expected after curated ingest). Prefer this over guessing.
 */

export const AWARDS_FILM_SLUG_BY_TITLE: Record<string, string> = {
  "The Odyssey": "the-odyssey-2026",
  "Project Hail Mary": "project-hail-mary-2026",
  Obsession: "obsession-2026",
  "The Debut": "the-debut-2026",
  "Wild Horse Nine": "wild-horse-nine-2026",
  "The Invite": "the-invite-2026",
  Digger: "digger-2026",
  "Disclosure Day": "disclosure-day-2026",
  "The Drama": "the-drama-2026",
}

/** Actor display name → site slug for nominees we already link on production. */
export const AWARDS_ACTOR_SLUG_BY_NAME: Record<string, string> = {
  "Matt Damon": "matt-damon",
  "Anne Hathaway": "anne-hathaway",
  "Samantha Morton": "samantha-morton",
  "John Leguizamo": "john-leguizamo",
  "Robert Pattinson": "robert-pattinson",
  "Ryan Gosling": "ryan-gosling",
  "Inde Navarrette": "inde-navarrette",
  "Julianne Moore": "julianne-moore",
  "John Malkovich": "john-malkovich",
  "Emily Blunt": "emily-blunt",
  "Olivia Wilde": "olivia-wilde",
  Zendaya: "zendaya",
  "Seth Rogen": "seth-rogen",
  "Tom Cruise": "tom-cruise",
  "Penélope Cruz": "penelope-cruz",
  "Edward Norton": "edward-norton",
  "Paul Giamatti": "paul-giamatti",
  "Sam Rockwell": "sam-rockwell",
  "Andrew Garfield": "andrew-garfield",
}

export function awardsFilmSlug(title: string): string | null {
  return AWARDS_FILM_SLUG_BY_TITLE[title] ?? null
}

export function awardsActorSlug(name: string): string | null {
  return AWARDS_ACTOR_SLUG_BY_NAME[name] ?? null
}
