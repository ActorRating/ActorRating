/**
 * Static Markdown bodies for negotiated pages that do not need the DB.
 * No invented counts — scores and tallies belong only on live rating pages/hubs.
 *
 * List files are read with fs + gray-matter only (no `marked`) so this module
 * stays Jest/Node-friendly and does not pull the HTML renderer.
 */

import fs from "fs"
import path from "path"
import matter from "gray-matter"
import { BAYESIAN_M, BAYESIAN_PRIOR_FALLBACK } from "@/lib/movie-best-performances/ranking"
import { MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE } from "@/lib/ratings/community-stats"
import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
} from "@/lib/ratings/community-stats"
import { getPublicSiteOrigin } from "@/lib/site-url"
import { listEnabledHubPaths } from "@/lib/movie-best-performances/hub-allowlist"

function origin(): string {
  return getPublicSiteOrigin()
}

/** Same candidate dirs as load-lists (standalone Docker + monorepo). */
function resolveListsDir(): string | null {
  const candidates = [
    path.join(process.cwd(), "content", "lists"),
    path.join(__dirname, "..", "..", "..", "content", "lists"),
    path.join(__dirname, "..", "..", "..", "..", "content", "lists"),
  ]
  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) return dir
    } catch {
      /* continue */
    }
  }
  return null
}

type ListIndexEntry = {
  slug: string
  title: string
  description: string
  publishedAt: Date
}

function loadListIndexEntries(): ListIndexEntry[] {
  const dir = resolveListsDir()
  if (!dir) return []
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
  const entries: ListIndexEntry[] = []
  for (const file of files) {
    const raw = fs.readFileSync(path.join(dir, file), "utf-8")
    const { data } = matter(raw)
    if (!data.title || !data.description || !data.publishedAt) continue
    const publishedAt =
      data.publishedAt instanceof Date
        ? data.publishedAt
        : new Date(String(data.publishedAt))
    if (Number.isNaN(publishedAt.getTime())) continue
    entries.push({
      slug: file.replace(/\.md$/, ""),
      title: String(data.title),
      description: String(data.description),
      publishedAt,
    })
  }
  return entries.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
}

export function renderHomeMarkdown(): string {
  const base = origin()
  // Sync path uses override-default listEnabledHubPaths; runtime HTML hubs use DB.
  const hubs = listEnabledHubPaths().map(
    (href) => `- [${base}${href}](${base}${href})`,
  )
  return [
    "# ActorRating",
    "",
    "Community ratings for individual acting performances — craft criteria, not overall film quality.",
    "",
    "Public community scores use **signed-in ratings only**. Guest ratings are stored but excluded from the public average. Scores use a 0–10 scale. When there are no signed-in ratings, pages invite the first rating instead of inventing a number.",
    "",
    "## Key pages",
    "",
    `- [Lists](${base}/lists)`,
    `- [Methodology](${base}/methodology)`,
    `- [About](${base}/about)`,
    `- [llms.txt](${base}/llms.txt)`,
    `- [Sitemap](${base}/sitemap.xml)`,
    "",
    "## Best-performances hubs (data-driven allowlist)",
    "",
    hubs.length > 0
      ? hubs.join("\n")
      : "_No hubs currently enabled._",
    "",
    "Hub enablement is re-evaluated from the database (enough lead/supporting roles with enough signed-in ratings). It is not hard-coded to a target count of films.",
    "",
  ].join("\n")
}

export function renderListsIndexMarkdown(): string {
  const base = origin()
  const lists = loadListIndexEntries()
  const lines = [
    "# Lists",
    "",
    "Hand-authored performance listicles that dig into acting — with real links to ActorRating community scores.",
    "",
  ]
  if (lists.length === 0) {
    lines.push("No lists published yet.", "")
    return lines.join("\n")
  }
  for (const list of lists) {
    lines.push(`- [${list.title}](${base}/lists/${list.slug}) — ${list.description}`)
  }
  lines.push("")
  return lines.join("\n")
}

/** Full list body from content/lists/{slug}.md (frontmatter title + source markdown). */
export function renderListMarkdown(slug: string): string | null {
  if (!slug || slug.includes("/") || slug.includes("..") || slug.includes("\\")) {
    return null
  }
  const dir = resolveListsDir()
  if (!dir) return null
  const file = path.join(dir, `${slug}.md`)
  if (!fs.existsSync(file)) return null
  const raw = fs.readFileSync(file, "utf-8")
  const { data, content } = matter(raw)
  const title = typeof data.title === "string" ? data.title.trim() : slug
  const description =
    typeof data.description === "string" ? data.description.trim() : ""
  const parts = [`# ${title}`, ""]
  if (description) {
    parts.push(description, "")
  }
  parts.push(content.replace(/^\uFEFF/, "").trim(), "")
  return parts.join("\n")
}

export function renderMethodologyMarkdown(): string {
  const base = origin()
  const lastUpdated = new Date().toISOString().slice(0, 10)
  const criteria = COMMUNITY_STAT_FIELDS.map(
    (field) => `1. **${COMMUNITY_CRITERION_LABELS[field]}** (\`${field}\`)`,
  ).join("\n")

  return [
    "# Methodology — how ActorRating scores work",
    "",
    `Last updated: ${lastUpdated} (page build / deploy date). Rules below match the live product code — not marketing estimates.`,
    "",
    "## What is rated",
    "",
    "ActorRating rates **acting performances** — an actor in a specific movie — not overall film quality. A performance page lives at `/rate/{movie}/{actor}`.",
    "",
    "## Five criteria",
    "",
    "Each rating scores these dimensions (labels match the live rating UI). Internally each dimension is stored 0–100 under the field names in parentheses:",
    "",
    criteria,
    "",
    "## Community score",
    "",
    "- For one rating: mean of the five dimension scores (0–100), then shown on a **0–10** scale (one decimal).",
    "- For a performance pair: mean across **signed-in ratings only** (`userId` not null). Guest ratings are stored but excluded from the public community average.",
    "- When there are zero signed-in ratings, there is no community aggregate; the UI invites the first rating instead of inventing a number.",
    "",
    "## Ranking when few ratings exist",
    "",
    "On best-performances hubs, **displayed** scores remain the plain community average and signed-in count. **Sort order** uses a Bayesian pull toward the film prior so a single extreme score does not dominate.",
    "",
    "```",
    "sortScore = (n/(n+m))·avg10 + (m/(n+m))·C",
    "```",
    "",
    `- \`m = ${BAYESIAN_M}\` (fixed in ranking code)`,
    `- \`C\` = mean of avg10 among roles with at least one signed-in rating on that film; if none, \`${BAYESIAN_PRIOR_FALLBACK}\``,
    "",
    "## Indexable rate pages",
    "",
    `A \`/rate/...\` page is treated as indexable when the role is not MINOR (LEAD/SUPPORTING), the movie is not a malformed/featurette junk title, and the page has real unique content: a named role/character plus film context (awards, other rated roles, and best-performances hub links appear when data exists). Thin/MINOR pages stay rateable but noindex. Public community score display still requires **${MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE} signed-in ratings** — separate from indexing.`,
    "",
    "## TMDB",
    "",
    "Cast, posters, and filmography metadata may come from The Movie Database (TMDB). ActorRating community craft scores are separate.",
    "",
    "## See also",
    "",
    `- [About](${base}/about)`,
    `- [llms.txt](${base}/llms.txt)`,
    "",
  ].join("\n")
}

export function renderAboutMarkdown(): string {
  const base = origin()
  return [
    "# About ActorRating",
    "",
    "## What is ActorRating?",
    "",
    "ActorRating is a community for rating acting performances — individual turns in specific films, not overall movies.",
    "",
    "Browse performances, score the ones you've seen, and see how your take compares with everyone else. The focus is craft, not the poster.",
    "",
    "## Why rate acting instead of movies?",
    "",
    "A great performance can live in a mediocre film. A weak one can hide inside a classic. Rating the movie as a whole buries craft under writing, design, and marketing.",
    "",
    "Scoring the performance lets you compare actors across roles and careers, and surface work that deserved more attention.",
    "",
    "## Membership",
    "",
    "- You can browse freely without an account.",
    "- Create a free account to submit ratings and keep a history.",
    "- ActorRating is free to use.",
    "- Anyone with an account can submit ratings. Public community averages use signed-in ratings only.",
    "",
    "## How do I rate a performance?",
    "",
    "Find an actor's role in a film — from Discover, search, lists, or a best-performances hub — then score it with a quick 0–10 slider, or open the five craft dimensions for a fuller take.",
    "",
    "## Criteria (live UI labels)",
    "",
    ...COMMUNITY_STAT_FIELDS.map(
      (field) => `- **${COMMUNITY_CRITERION_LABELS[field]}**`,
    ),
    "",
    "## See also",
    "",
    `- [Methodology](${base}/methodology)`,
    `- [Lists](${base}/lists)`,
    `- [llms.txt](${base}/llms.txt)`,
    "",
  ].join("\n")
}
