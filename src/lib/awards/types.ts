/** Shared awards-hub types (data file + SSR pages). */

export type AwardsEventSlug =
  | "golden-globes-2027"
  | "critics-choice-2027"
  | "actor-awards-2027"
  | "oscars-2027"

export type AwardsNominee = {
  actorName: string
  /** Site actor slug when known; null if not mapped yet. */
  actorSlug: string | null
  filmTitle: string
  /** Site movie slug when known; null if catalog gap. */
  movieSlug: string | null
  /** Optional character name from official materials (never invent). */
  characterName?: string | null
}

export type AwardsCategory = {
  id: string
  name: string
  /** Short Content-authored intro; keep honest, no odds/forecasts. */
  editorialIntro: string
  nominees: AwardsNominee[]
}

export type AwardsEvent = {
  slug: AwardsEventSlug
  name: string
  shortName: string
  /** Ceremony date ISO (YYYY-MM-DD), UTC calendar day. */
  ceremonyDate: string
  /** Nominations announcement date when known. */
  nominationsDate: string | null
  /** Official source URL(s) for the nominee list on this page. */
  sources: Array<{ label: string; url: string }>
  /** Index/hero blurb. */
  intro: string
  categories: AwardsCategory[]
}
