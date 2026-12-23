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

  it("auto-loads the Brad Pitt and Al Pacino ranked lists", () => {
    const slugs = loadAllLists().map((list) => list.slug)
    expect(slugs).toContain("brad-pitt-performances-ranked")
    expect(slugs).toContain("al-pacino-performances-ranked")

    const pitt = loadListBySlug("brad-pitt-performances-ranked")
    expect(pitt).not.toBeNull()
    expect(pitt?.title).toContain("Brad Pitt")
    expect(pitt?.publishedAt.toISOString().startsWith("2026-12-23")).toBe(true)
    expect(pitt?.entries).toHaveLength(31)
    expect(pitt?.entries[0]).toEqual({
      actorSlug: "brad-pitt",
      movieSlug: "the-assassination-of-jesse-james-by-the-coward-robert-ford-2007",
    })
    expect(pitt?.introMarkdown).toContain("8.8/10 from 3")

    const pacino = loadListBySlug("al-pacino-performances-ranked")
    expect(pacino).not.toBeNull()
    expect(pacino?.title).toContain("Al Pacino")
    expect(pacino?.publishedAt.toISOString().startsWith("2026-12-23")).toBe(true)
    expect(pacino?.entries).toHaveLength(23)
    expect(pacino?.entries[0]).toEqual({
      actorSlug: "al-pacino",
      movieSlug: "the-godfather-part-ii-1974",
    })
    expect(pacino?.introMarkdown).toContain("9.4/10 from 4 signed-in ratings")
  })
})
