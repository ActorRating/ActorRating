/**
 * @jest-environment node
 */

jest.mock("server-only", () => ({}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    actor: {
      findMany: jest.fn(),
    },
    movie: {
      findMany: jest.fn(),
    },
    performance: {
      findMany: jest.fn(),
    },
    rating: {
      findMany: jest.fn(),
    },
    // listEligibleHubMovies — empty means only HUB_ENABLED_SLUGS override applies
    $queryRaw: jest.fn().mockResolvedValue([]),
  },
}))

jest.mock("@/lib/rate-page-seo", () => ({
  isRatePageIndexable: jest.fn(() => true),
}))

import { enrichListEntries, resetListHubCacheForTests } from "../enrich-entries"
import { prisma } from "@/lib/prisma"
import type { ListEntryFrontmatter } from "../load-lists"

function mockCatalog(opts: {
  actor: { id: string; name: string; slug: string; imageUrl: string | null } | null
  movie: {
    id: string
    title: string
    year: number
    slug: string
    indexingCohort: number
    isFeaturette: boolean
    posterUrl: string | null
    tmdbRating: number | null
  } | null
}) {
  ;(prisma.actor.findMany as jest.Mock).mockResolvedValue(
    opts.actor ? [opts.actor] : [],
  )
  ;(prisma.movie.findMany as jest.Mock).mockResolvedValue(
    opts.movie ? [opts.movie] : [],
  )
  ;(prisma.performance.findMany as jest.Mock).mockResolvedValue([])
  ;(prisma.rating.findMany as jest.Mock).mockResolvedValue([])
}

describe("enrichListEntries", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    resetListHubCacheForTests()
  })

  it("sets actorPath for all entries", async () => {
    mockCatalog({
      actor: {
        id: "actor-id-1",
        name: "Test Actor",
        slug: "test-actor",
        imageUrl: null,
      },
      movie: {
        id: "movie-id-1",
        title: "Test Movie",
        year: 2020,
        slug: "test-movie-2020",
        indexingCohort: 0,
        isFeaturette: false,
        posterUrl: null,
        tmdbRating: null,
      },
    })

    const entries: ListEntryFrontmatter[] = [
      { actorSlug: "test-actor", movieSlug: "test-movie-2020" },
    ]

    const enriched = await enrichListEntries(entries, "test-list")

    expect(enriched).toHaveLength(1)
    expect(enriched[0].actorPath).toBe("/actors/test-actor")
  })

  it("sets hubPath to null for non-allowlisted films", async () => {
    mockCatalog({
      actor: {
        id: "actor-id-1",
        name: "Test Actor",
        slug: "test-actor",
        imageUrl: null,
      },
      movie: {
        id: "movie-id-1",
        title: "Non Allowlisted Movie",
        year: 2020,
        slug: "non-allowlisted-2020",
        indexingCohort: 0,
        isFeaturette: false,
        posterUrl: null,
        tmdbRating: null,
      },
    })

    const entries: ListEntryFrontmatter[] = [
      { actorSlug: "test-actor", movieSlug: "non-allowlisted-2020" },
    ]

    const enriched = await enrichListEntries(entries, "test-list")

    expect(enriched).toHaveLength(1)
    expect(enriched[0].hubPath).toBeNull()
  })

  it("sets hubPath for allowlisted films (the-odyssey-2026)", async () => {
    mockCatalog({
      actor: {
        id: "actor-id-1",
        name: "Anne Hathaway",
        slug: "anne-hathaway",
        imageUrl: null,
      },
      movie: {
        id: "movie-id-1",
        title: "The Odyssey",
        year: 2026,
        slug: "the-odyssey-2026",
        indexingCohort: 0,
        isFeaturette: false,
        posterUrl: null,
        tmdbRating: null,
      },
    })

    const entries: ListEntryFrontmatter[] = [
      { actorSlug: "anne-hathaway", movieSlug: "the-odyssey-2026" },
    ]

    const enriched = await enrichListEntries(entries, "test-list")

    expect(enriched).toHaveLength(1)
    expect(enriched[0].hubPath).toBe("/movies/the-odyssey-2026/best-performances")
  })

  it("handles missing actor/movie gracefully", async () => {
    mockCatalog({ actor: null, movie: null })

    const entries: ListEntryFrontmatter[] = [
      { actorSlug: "missing-actor", movieSlug: "missing-movie" },
    ]

    const enriched = await enrichListEntries(entries, "test-list")

    expect(enriched).toHaveLength(1)
    expect(enriched[0].exists).toBe(false)
    expect(enriched[0].actorPath).toBe("/actors/missing-actor")
    expect(enriched[0].hubPath).toBeNull()
  })
})
