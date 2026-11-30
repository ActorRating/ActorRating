import { computeRelatedLists } from "../related-lists"
import type { ParsedListDocument } from "../load-lists"

const mockList = (
  slug: string,
  entries: Array<{ actorSlug: string; movieSlug: string }>,
  overrides: Partial<ParsedListDocument> = {},
): ParsedListDocument => ({
  slug,
  title: `${slug} title`,
  description: "Test list",
  publishedAt: new Date("2026-01-01"),
  entries,
  introMarkdown: "",
  entryMarkdown: [],
  fileMtime: new Date(),
  ...overrides,
})

describe("computeRelatedLists", () => {
  it("returns lists with shared actorSlugs, ranked by overlap", () => {
    const current = mockList("list-a", [
      { actorSlug: "actor-1", movieSlug: "movie-1" },
      { actorSlug: "actor-2", movieSlug: "movie-2" },
    ])

    const lists = [
      current,
      mockList("list-b", [
        { actorSlug: "actor-1", movieSlug: "movie-3" },
      ]),
      mockList("list-c", [
        { actorSlug: "actor-1", movieSlug: "movie-1" },
        { actorSlug: "actor-2", movieSlug: "movie-4" },
      ]),
      mockList("list-d", [{ actorSlug: "actor-99", movieSlug: "movie-99" }]),
    ]

    const related = computeRelatedLists(current, lists)

    expect(related).toHaveLength(3)
    expect(related[0].slug).toBe("list-c")
    expect(related[1].slug).toBe("list-b")
  })

  it("returns lists with shared movieSlugs, ranked by overlap", () => {
    const current = mockList("list-a", [
      { actorSlug: "actor-1", movieSlug: "movie-1" },
    ])

    const lists = [
      current,
      mockList("list-b", [
        { actorSlug: "actor-2", movieSlug: "movie-1" },
      ]),
      mockList("list-c", [
        { actorSlug: "actor-3", movieSlug: "movie-2" },
      ]),
    ]

    const related = computeRelatedLists(current, lists)

    expect(related[0].slug).toBe("list-b")
    expect(related[1].slug).toBe("list-c")
  })

  it("includes mentions in overlap calculation", () => {
    const current = mockList(
      "list-a",
      [{ actorSlug: "actor-1", movieSlug: "movie-1" }],
      {
        mentions: [{ actorSlug: "actor-2", movieSlug: "movie-2" }],
      },
    )

    const lists = [
      current,
      mockList("list-b", [
        { actorSlug: "actor-2", movieSlug: "movie-3" },
      ]),
      mockList("list-c", [
        { actorSlug: "actor-99", movieSlug: "movie-99" },
      ]),
    ]

    const related = computeRelatedLists(current, lists)

    expect(related[0].slug).toBe("list-b")
  })

  it("falls back to recency when fewer than maxCount have overlap", () => {
    const current = mockList("list-a", [
      { actorSlug: "actor-1", movieSlug: "movie-1" },
    ])

    const lists = [
      current,
      mockList(
        "list-b",
        [{ actorSlug: "actor-1", movieSlug: "movie-2" }],
        { publishedAt: new Date("2026-03-01") },
      ),
      mockList(
        "list-c",
        [{ actorSlug: "actor-99", movieSlug: "movie-99" }],
        { publishedAt: new Date("2026-05-01") },
      ),
      mockList(
        "list-d",
        [{ actorSlug: "actor-98", movieSlug: "movie-98" }],
        { publishedAt: new Date("2026-02-01") },
      ),
    ]

    const related = computeRelatedLists(current, lists, { maxCount: 3 })

    expect(related).toHaveLength(3)
    expect(related[0].slug).toBe("list-b")
    expect(related[1].slug).toBe("list-c")
    expect(related[2].slug).toBe("list-d")
  })

  it("excludes the current list slug", () => {
    const current = mockList("list-a", [
      { actorSlug: "actor-1", movieSlug: "movie-1" },
    ])

    const lists = [
      current,
      mockList("list-b", [
        { actorSlug: "actor-2", movieSlug: "movie-2" },
      ]),
    ]

    const related = computeRelatedLists(current, lists)

    expect(related.every((r) => r.slug !== "list-a")).toBe(true)
  })

  it("excludes additional slugs via options", () => {
    const current = mockList("list-a", [
      { actorSlug: "actor-1", movieSlug: "movie-1" },
    ])

    const lists = [
      current,
      mockList("how-to", [
        { actorSlug: "actor-2", movieSlug: "movie-2" },
      ]),
      mockList("list-b", [
        { actorSlug: "actor-3", movieSlug: "movie-3" },
      ]),
    ]

    const related = computeRelatedLists(current, lists, {
      excludeSlugs: ["how-to"],
    })

    expect(related.every((r) => r.slug !== "how-to")).toBe(true)
  })

  it("uses manual relatedListSlugs override when present", () => {
    const current = mockList(
      "list-a",
      [{ actorSlug: "actor-1", movieSlug: "movie-1" }],
      {
        relatedListSlugs: ["list-c", "list-b"],
      },
    )

    const lists = [
      current,
      mockList("list-b", [
        { actorSlug: "actor-99", movieSlug: "movie-99" },
      ]),
      mockList("list-c", [
        { actorSlug: "actor-98", movieSlug: "movie-98" },
      ]),
      mockList("list-d", [
        { actorSlug: "actor-1", movieSlug: "movie-1" },
      ]),
    ]

    const related = computeRelatedLists(current, lists)

    expect(related).toHaveLength(2)
    expect(related[0].slug).toBe("list-c")
    expect(related[1].slug).toBe("list-b")
  })

  it("respects maxCount option", () => {
    const current = mockList("list-a", [
      { actorSlug: "actor-1", movieSlug: "movie-1" },
    ])

    const lists = [
      current,
      mockList("list-b", [
        { actorSlug: "actor-2", movieSlug: "movie-2" },
      ]),
      mockList("list-c", [
        { actorSlug: "actor-3", movieSlug: "movie-3" },
      ]),
      mockList("list-d", [
        { actorSlug: "actor-4", movieSlug: "movie-4" },
      ]),
    ]

    const related = computeRelatedLists(current, lists, { maxCount: 2 })

    expect(related).toHaveLength(2)
  })

  it("sorts by recency when overlap is equal", () => {
    const current = mockList("list-a", [
      { actorSlug: "actor-1", movieSlug: "movie-1" },
    ])

    const lists = [
      current,
      mockList(
        "list-b",
        [{ actorSlug: "actor-1", movieSlug: "movie-2" }],
        { publishedAt: new Date("2026-02-01") },
      ),
      mockList(
        "list-c",
        [{ actorSlug: "actor-1", movieSlug: "movie-3" }],
        { publishedAt: new Date("2026-05-01") },
      ),
    ]

    const related = computeRelatedLists(current, lists)

    expect(related[0].slug).toBe("list-c")
    expect(related[1].slug).toBe("list-b")
  })
})
