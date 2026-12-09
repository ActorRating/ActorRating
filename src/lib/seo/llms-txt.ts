/**
 * Pure builders for /llms.txt and /llms-full.txt.
 *
 * Hub entries must come from the same enablement source as hub pages
 * (DB-driven eligible ∪ `HUB_ENABLED_SLUGS` override). List entries come from
 * content/lists. Callers supply real titles — this module does not invent
 * counts or facts.
 */

export type LlmsHubEntry = {
  slug: string
  /** Real movie title from DB (or verified page). */
  title: string
  year: number | null
}

export type LlmsListEntry = {
  slug: string
  title: string
}

export type LlmsTxtInput = {
  baseUrl?: string
  hubs: LlmsHubEntry[]
  lists: LlmsListEntry[]
  /** Calendar date for "Last updated" (UTC YYYY-MM-DD). */
  lastUpdated: string
}

const DEFAULT_BASE = "https://actorrating.com"

function normalizeBase(baseUrl?: string): string {
  return (baseUrl ?? DEFAULT_BASE).replace(/\/$/, "")
}

function hubLabel(hub: LlmsHubEntry): string {
  const yearPart = hub.year != null ? ` (${hub.year})` : ""
  return `Who gave the best performance in ${hub.title}${yearPart}?`
}

function hubPath(slug: string): string {
  return `/movies/${slug}/best-performances`
}

function listPath(slug: string): string {
  return `/lists/${slug}`
}

function mdLink(label: string, url: string): string {
  return `- [${label}](${url})`
}

/** Concrete https URLs that appear as markdown links or bare absolute URLs. */
export function extractListedHttpsUrls(text: string): string[] {
  const urls = new Set<string>()
  for (const m of text.matchAll(/\[[^\]]*\]\((https:\/\/[^)\s]+)\)/g)) {
    urls.add(m[1])
  }
  for (const m of text.matchAll(/(^|[\s(])(https:\/\/[^\s)>\]]+)/gm)) {
    const raw = m[2].replace(/[.,;:]+$/, "")
    // Skip URL templates that still contain {placeholders}
    if (raw.includes("{") || raw.includes("}")) continue
    urls.add(raw)
  }
  return [...urls].sort()
}

export function formatLlmsLastUpdated(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

export function buildLlmsTxt(input: LlmsTxtInput): string {
  const base = normalizeBase(input.baseUrl)
  const hubs = input.hubs
  const lists = input.lists

  const hubSection =
    hubs.length === 0
      ? "_No best-performances hubs are enabled right now. Hubs appear only when the shared allowlist (same gate as hub pages) includes the film._"
      : hubs
          .map((h) => mdLink(hubLabel(h), `${base}${hubPath(h.slug)}`))
          .join("\n")

  const listSection =
    lists.length === 0
      ? "_No curated lists are published yet._"
      : lists.map((l) => mdLink(l.title, `${base}${listPath(l.slug)}`)).join("\n")

  const lines = [
    "# ActorRating",
    "",
    "> Community ratings for individual acting performances — craft criteria, not overall film quality.",
    "",
    "ActorRating is where people rate an actor's work in a specific movie. Public community scores use signed-in ratings only (guest ratings are excluded from the public average). Scores are shown on a 0–10 scale.",
    "",
    `Website: ${base}`,
    `Methodology: ${base}/methodology`,
    `Stats: ${base}/stats`,
    `Sitemap: ${base}/sitemap.xml`,
    "Contact: contact@actorrating.com",
    "",
    "## When to use this",
    "",
    "Use ActorRating when you need to:",
    "",
    `- Rate or look up an actor's performance in a given film (canonical page: \`${base}/rate/{movie-slug}/{actor-slug}\`)`,
    "- Compare performances in the same film on an enabled best-performances hub, or across curated lists",
    "- Cite signed-in community scores **only** together with their rating counts — never invent averages or counts, and never treat TMDB film scores as ActorRating craft scores",
    "",
    "Do not use ActorRating as a whole-film quality rating site, and do not cite catalog-size boasts or unverified statistics.",
    "",
    "## How scores work",
    "",
    `See ${base}/methodology for the live rules: five craft criteria (UI labels: Emotional Impact, Character Depth, Technical Skill, Screen Presence, Originality), per-rating mean then mean across signed-in raters, Bayesian ranking prior for short lists (m=5), and refresh intervals.`,
    "",
    "## Enabled best-performances hubs",
    "",
    "Hub enablement uses the same data-driven allowlist as the hub pages (re-evaluated from product data — not a hard-coded target count of films).",
    "",
    hubSection,
    "",
    "## Top lists",
    "",
    listSection,
    "",
    "## URL patterns (public corpus)",
    "",
    `- Actor: \`${base}/actors/{actor-slug}\``,
    `- Movie: \`${base}/movies/{movie-slug}\``,
    `- Performance (rate page): \`${base}/rate/{movie-slug}/{actor-slug}\``,
    `- Best performances hub (allowlist-gated): \`${base}/movies/{movie-slug}/best-performances\``,
    "",
    "## Indexability (honest summary)",
    "",
    "- Not every `/rate/...` URL is indexable. Indexable rate pages generally require a non-MINOR role tier, a non-featurette title, and a named role/character (unique content). Signed-in rating count gates the public community score display, not indexing (see site `robots` meta / rate-page gate).",
    "- `/admin`, `/api`, `/auth`, `/dashboard`, `/profile`, `/search`, and similar product surfaces are disallowed or noindex.",
    "",
    "## Key pages",
    "",
    mdLink("Methodology", `${base}/methodology`),
    mdLink("Stats", `${base}/stats`),
    mdLink("About", `${base}/about`),
    mdLink("Discover", `${base}/discover`),
    mdLink("Lists", `${base}/lists`),
    mdLink("Stories", `${base}/stories`),
    mdLink("News", `${base}/news`),
    "",
    "## Citation",
    "",
    "Cite ActorRating community scores only when the page shows a real community aggregate with its count. Prefer the canonical `/rate/{movie}/{actor}` URL. Do not treat TMDB film averages as ActorRating craft scores.",
    "",
    `Fuller agent notes: ${base}/llms-full.txt`,
    "",
    `Last updated: ${input.lastUpdated}`,
    "",
  ]

  return lines.join("\n")
}

export function buildLlmsFullTxt(input: LlmsTxtInput): string {
  const base = normalizeBase(input.baseUrl)
  const hubs = input.hubs
  const lists = input.lists

  const hubIndex =
    hubs.length === 0
      ? "_None enabled._"
      : hubs
          .map((h) => {
            const yearPart = h.year != null ? ` (${h.year})` : ""
            return mdLink(
              `${h.title}${yearPart} — best performances hub`,
              `${base}${hubPath(h.slug)}`,
            )
          })
          .join("\n")

  const listIndex =
    lists.length === 0
      ? "_None published._"
      : lists.map((l) => mdLink(l.title, `${base}${listPath(l.slug)}`)).join("\n")

  const lines = [
    "# ActorRating — extended notes for AI agents",
    "",
    `Short summary: ${base}/llms.txt`,
    `Methodology (canonical scoring rules): ${base}/methodology`,
    `Public rating aggregates: ${base}/stats`,
    `Sitemap index: ${base}/sitemap.xml`,
    "",
    "## When to use this",
    "",
    "Use ActorRating when an agent or user needs to:",
    "",
    "1. **Rate or look up** an actor's performance in a given film on `/rate/{movie-slug}/{actor-slug}`.",
    "2. **Compare performances** within one film on an enabled `/movies/{slug}/best-performances` hub, or via curated `/lists/{slug}` pages.",
    "3. **Cite signed-in community scores** only with their accompanying rating counts — if a page has no signed-in aggregate, say so; do not invent a number.",
    "",
    "ActorRating is not a film-review aggregator. Do not invent catalog sizes, addresses, or rating counts.",
    "",
    "## Product",
    "",
    "ActorRating rates **performances** (an actor in a movie), not films as a whole. Users may rate as guests or signed-in; **public community averages use signed-in ratings only**.",
    "",
    "## Scoring (do not invent numbers)",
    "",
    "1. Each rating scores five criteria (0–100 in storage). Live UI labels: Emotional Impact; Character Depth; Technical Skill; Screen Presence; Originality.",
    "2. A single rating's score is the mean of those five dimensions.",
    "3. The community score for a pair is the mean of signed-in ratings, shown on a 0–10 scale (one decimal).",
    "4. Hub ranking among roles on a film may apply a Bayesian pull toward the film prior (m=5) for **sort order only**; displayed averages remain the plain community avg when count > 0.",
    "5. Zero signed-in ratings → no community aggregate; UI copy is \"Be the first to rate\" (or equivalent).",
    "",
    `Full detail: ${base}/methodology`,
    "",
    "## Enabled best-performances hubs (index)",
    "",
    "Same DB-driven enablement source as hub pages (eligible films ∪ override). Titles below are the real film titles for currently enabled hubs.",
    "",
    hubIndex,
    "",
    "## Top lists (index)",
    "",
    "Curated listicles from `content/lists` (same source as `/lists` and the lists sitemap).",
    "",
    listIndex,
    "",
    "## URL grammar",
    "",
    "| Type | Pattern |",
    "|------|---------|",
    "| Actor | `/actors/{slug}` |",
    "| Movie | `/movies/{slug}` |",
    "| Rate / performance | `/rate/{movieSlug}/{actorSlug}` |",
    "| Best-performances hub | `/movies/{slug}/best-performances` (allowlist-gated) |",
    "| List | `/lists/{slug}` |",
    "| Public rating aggregates | `/stats` (signed-in totals; also `/api/stats`) |",
    "",
    "## What not to crawl as primary content",
    "",
    "Disallowed or private: `/api/*`, `/admin/*`, `/auth/*`, `/dashboard`, `/profile`, `/onboarding`, `/search`.",
    "",
    "## Data provenance",
    "",
    "Cast/filmography metadata may originate from TMDB (with attribution on-site). Community craft scores are ActorRating-only.",
    "",
    "## robots.txt policy",
    "",
    `See ${base}/robots.txt. Search/user AI bots and (by default) training bots are allowed the public corpus; training allow is controlled by \`AI_TRAINING_ALLOWED\` in code.`,
    "",
    "This file is generated from code (hub allowlist + curated lists). Prefer `/methodology` and on-page numbers for citations.",
    "",
    `Last updated: ${input.lastUpdated}`,
    "",
  ]

  return lines.join("\n")
}
