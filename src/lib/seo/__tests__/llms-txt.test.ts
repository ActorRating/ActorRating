/**
 * @jest-environment node
 */

import fs from "fs"
import path from "path"
import { HUB_ENABLED_SLUGS } from "@/lib/movie-best-performances/hub-allowlist"
import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  extractListedHttpsUrls,
  formatLlmsLastUpdated,
} from "@/lib/seo/llms-txt"

const REPO = path.join(__dirname, "..", "..", "..", "..")

const sampleHubs = [
  { slug: "the-odyssey-2026", title: "The Odyssey", year: 2026 },
]
const sampleLists = [
  { slug: "matt-damon-performances-ranked", title: "Matt Damon performances ranked" },
  { slug: "how-to-rate-an-acting-performance", title: "How to rate an acting performance" },
]

describe("llms.txt builders", () => {
  it("includes When to use this guidance and honest citation rules", () => {
    const text = buildLlmsTxt({
      hubs: sampleHubs,
      lists: sampleLists,
      lastUpdated: "2026-12-07",
    })
    expect(text).toMatch(/## When to use this/i)
    expect(text).toMatch(/Rate or look up an actor's performance/i)
    expect(text).toMatch(/Compare performances/i)
    expect(text).toMatch(/signed-in community scores/i)
    expect(text).toMatch(/rating counts/i)
    expect(text).not.toMatch(/570\s*K/i)
    expect(text).not.toMatch(/208\s*K/i)
    expect(text).toContain("Last updated: 2026-12-07")
    expect(text).toContain(
      "https://actorrating.com/movies/the-odyssey-2026/best-performances",
    )
    expect(text).toContain(
      "https://actorrating.com/lists/matt-damon-performances-ranked",
    )
  })

  it("llms-full is fuller: hub and list indexes with titles", () => {
    const full = buildLlmsFullTxt({
      hubs: sampleHubs,
      lists: sampleLists,
      lastUpdated: "2026-12-07",
    })
    expect(full.length).toBeGreaterThan(
      buildLlmsTxt({
        hubs: sampleHubs,
        lists: sampleLists,
        lastUpdated: "2026-12-07",
      }).length,
    )
    expect(full).toMatch(/## When to use this/i)
    expect(full).toContain("The Odyssey (2026) — best performances hub")
    expect(full).toContain("Matt Damon performances ranked")
    expect(full).toContain("## Enabled best-performances hubs (index)")
    expect(full).toContain("## Top lists (index)")
  })

  it("extractListedHttpsUrls skips template placeholders", () => {
    const text = buildLlmsTxt({
      hubs: sampleHubs,
      lists: sampleLists,
      lastUpdated: "2026-12-07",
    })
    const urls = extractListedHttpsUrls(text)
    expect(urls.every((u) => !u.includes("{"))).toBe(true)
    expect(urls).toContain(
      "https://actorrating.com/movies/the-odyssey-2026/best-performances",
    )
    expect(urls).toContain("https://actorrating.com/methodology")
    expect(urls).toContain("https://actorrating.com/stats")
  })

  it("formatLlmsLastUpdated returns YYYY-MM-DD", () => {
    expect(formatLlmsLastUpdated(new Date("2026-12-07T15:30:00.000Z"))).toBe(
      "2026-12-07",
    )
  })

  it("hub URLs in builders stay aligned with HUB_ENABLED_SLUGS sample", () => {
    expect(HUB_ENABLED_SLUGS).toContain("the-odyssey-2026")
    const text = buildLlmsTxt({
      hubs: HUB_ENABLED_SLUGS.map((slug) => ({
        slug,
        title: "The Odyssey",
        year: 2026,
      })),
      lists: [],
      lastUpdated: "2026-12-07",
    })
    for (const slug of HUB_ENABLED_SLUGS) {
      expect(text).toContain(`/movies/${slug}/best-performances`)
    }
  })

  it("generate script and entrypoint wire-up exist", () => {
    const gen = fs.readFileSync(path.join(REPO, "scripts/generate-llms-txt.ts"), "utf-8")
    const check = fs.readFileSync(path.join(REPO, "scripts/check-llms-txt.ts"), "utf-8")
    const entry = fs.readFileSync(path.join(REPO, "docker-entrypoint.sh"), "utf-8")
    const dockerfile = fs.readFileSync(path.join(REPO, "Dockerfile"), "utf-8")
    expect(gen).toContain("listEnabledHubSlugs")
    expect(gen).toContain("listEligibleHubMovies")
    expect(gen).toContain("loadAllLists")
    expect(check).toContain("extractListedHttpsUrls")
    expect(entry).toContain("generate-llms-txt.js")
    expect(dockerfile).toContain("generate-llms-txt.ts")
  })
})
