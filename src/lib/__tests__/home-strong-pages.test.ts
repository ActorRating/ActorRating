/**
 * @jest-environment node
 */

import {
  HOME_FEATURED_LISTS_COUNT,
  HOME_LATEST_STORIES_COUNT,
  allListPathsFrom,
  featuredListLinksFrom,
  homepageStrongOutboundPaths,
  latestStoryLinksFrom,
  minClickDepthByPath,
  normalizeInternalPath,
} from "@/lib/home-strong-pages"
import { listEnabledHubPaths } from "@/lib/movie-best-performances/hub-allowlist"

function fakeLists(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    slug: `list-${i + 1}`,
    title: `List ${i + 1}`,
  }))
}

describe("home strong pages helpers", () => {
  it("features the newest lists (default 6) and keeps /lists for the rest", () => {
    const all = fakeLists(10)
    const featured = featuredListLinksFrom(all)
    expect(featured).toHaveLength(HOME_FEATURED_LISTS_COUNT)
    expect(featured.map((l) => l.href)).toEqual(
      all.slice(0, HOME_FEATURED_LISTS_COUNT).map((l) => `/lists/${l.slug}`),
    )
    expect(allListPathsFrom(all)).toHaveLength(all.length)
  })

  it("takes only the latest N stories without inventing titles", () => {
    const links = latestStoryLinksFrom(
      [
        { slug: "a", title: "Story A" },
        { slug: "b", title: "Story B" },
        { slug: "c", title: "Story C" },
        { slug: "d", title: "Story D" },
      ],
      HOME_LATEST_STORIES_COUNT,
    )
    expect(links).toEqual([
      { href: "/stories/a", label: "Story A" },
      { href: "/stories/b", label: "Story B" },
      { href: "/stories/c", label: "Story C" },
    ])
  })

  it("projects 1-click hubs + featured lists and 2-click remaining lists from /", () => {
    const hubs = listEnabledHubPaths()
    const all = fakeLists(8)
    const featured = featuredListLinksFrom(all).map((l) => l.href)
    const allLists = allListPathsFrom(all)
    const remaining = allLists.filter((p) => !featured.includes(p))

    const homeOut = homepageStrongOutboundPaths({
      hubHrefs: hubs,
      featuredListHrefs: featured,
      latestStoryHrefs: ["/stories/example"],
    })

    const adjacency = new Map<string, string[]>([
      ["/", homeOut],
      ["/lists", allLists],
    ])

    const depths = minClickDepthByPath(adjacency)
    for (const hub of hubs) {
      expect(depths.get(hub)).toBe(1)
    }
    for (const path of featured) {
      expect(depths.get(path)).toBe(1)
    }
    for (const path of remaining) {
      expect(depths.get(path)).toBe(2)
    }
  })

  it("normalizes same-site hrefs to pathnames", () => {
    expect(normalizeInternalPath("/lists/foo?x=1#y")).toBe("/lists/foo")
    expect(normalizeInternalPath("https://actorrating.com/lists/bar")).toBe(
      "/lists/bar",
    )
    expect(normalizeInternalPath("mailto:x@y.com")).toBeNull()
    expect(normalizeInternalPath("#section")).toBeNull()
  })
})
