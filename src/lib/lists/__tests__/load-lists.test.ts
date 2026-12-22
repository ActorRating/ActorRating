/**
 * @jest-environment node
 */

jest.mock("marked", () => ({
  marked: {
    parse: (markdown: string) => markdown,
  },
}))

import { loadAllLists, loadListBySlug } from "@/lib/lists/load-lists"

describe("load-lists", () => {
  it("auto-loads the Cillian Murphy and Robert De Niro ranked lists", () => {
    const slugs = loadAllLists().map((list) => list.slug)
    expect(slugs).toContain("cillian-murphy-performances-ranked")
    expect(slugs).toContain("robert-de-niro-performances-ranked")

    const murphy = loadListBySlug("cillian-murphy-performances-ranked")
    expect(murphy).not.toBeNull()
    expect(murphy?.title).toContain("Cillian Murphy")
    expect(murphy?.publishedAt.toISOString().startsWith("2026-12-22")).toBe(true)
    expect(murphy?.entries).toHaveLength(16)
    expect(murphy?.entries[0]).toEqual({
      actorSlug: "cillian-murphy",
      movieSlug: "oppenheimer-2023",
    })
    expect(murphy?.introMarkdown).toContain("8.9/10 from 24 signed-in ratings")

    const deniro = loadListBySlug("robert-de-niro-performances-ranked")
    expect(deniro).not.toBeNull()
    expect(deniro?.title).toContain("Robert De Niro")
    expect(deniro?.publishedAt.toISOString().startsWith("2026-12-22")).toBe(true)
    expect(deniro?.entries).toHaveLength(31)
    expect(deniro?.entries[0]).toEqual({
      actorSlug: "robert-de-niro",
      movieSlug: "taxi-driver-1976",
    })
    expect(deniro?.introMarkdown).toContain("9.7/10 from 5 signed-in ratings")
  })
})
