/**
 * @jest-environment node
 */

jest.mock("server-only", () => ({}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    actor: {
      findFirst: jest.fn(),
    },
    movie: {
      findFirst: jest.fn(),
    },
    performance: {
      findFirst: jest.fn(),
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

import { enrichListEntries } from "../enrich-entries"
import { prisma } from "@/lib/prisma"
import type { ListEntryFrontmatter } from "../load-lists"

describe("enrichListEntries", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("sets actorPath for all entries", async () => {
    const mockActor = prisma.actor.findFirst as jest.MockedFunction<
      typeof prisma.actor.findFirst
    >
    const mockMovie = prisma.movie.findFirst as jest.MockedFunction<
      typeof prisma.movie.findFirst
    >
    const mockPerformance = prisma.performance.findFirst as jest.MockedFunction<
      typeof prisma.performance.findFirst
    >
    const mockRatings = prisma.rating.findMany as jest.MockedFunction<
      typeof prisma.rating.findMany
    >

    mockActor.mockResolvedValue({
      id: "actor-id-1",
      name: "Test Actor",
      slug: "test-actor",
      imageUrl: null,
    })

    mockMovie.mockResolvedValue({
      id: "movie-id-1",
      title: "Test Movie",
      year: 2020,
      slug: "test-movie-2020",
      indexingCohort: null,
      isFeaturette: false,
      posterUrl: null,
      tmdbRating: null,
    })

    mockPerformance.mockResolvedValue(null)
    mockRatings.mockResolvedValue([])

    const entries: ListEntryFrontmatter[] = [
      { actorSlug: "test-actor", movieSlug: "test-movie-2020" },
    ]

    const enriched = await enrichListEntries(entries, "test-list")

    expect(enriched).toHaveLength(1)
    expect(enriched[0].actorPath).toBe("/actors/test-actor")
  })

  it("sets hubPath to null for non-allowlisted films", async () => {
    const mockActor = prisma.actor.findFirst as jest.MockedFunction<
      typeof prisma.actor.findFirst
    >
    const mockMovie = prisma.movie.findFirst as jest.MockedFunction<
      typeof prisma.movie.findFirst
    >
    const mockPerformance = prisma.performance.findFirst as jest.MockedFunction<
      typeof prisma.performance.findFirst
    >
    const mockRatings = prisma.rating.findMany as jest.MockedFunction<
      typeof prisma.rating.findMany
    >

    mockActor.mockResolvedValue({
      id: "actor-id-1",
      name: "Test Actor",
      slug: "test-actor",
      imageUrl: null,
    })

    mockMovie.mockResolvedValue({
      id: "movie-id-1",
      title: "Non Allowlisted Movie",
      year: 2020,
      slug: "non-allowlisted-2020",
      indexingCohort: null,
      isFeaturette: false,
      posterUrl: null,
      tmdbRating: null,
    })

    mockPerformance.mockResolvedValue(null)
    mockRatings.mockResolvedValue([])

    const entries: ListEntryFrontmatter[] = [
      { actorSlug: "test-actor", movieSlug: "non-allowlisted-2020" },
    ]

    const enriched = await enrichListEntries(entries, "test-list")

    expect(enriched).toHaveLength(1)
    expect(enriched[0].hubPath).toBeNull()
  })

  it("sets hubPath for allowlisted films (the-odyssey-2026)", async () => {
    const mockActor = prisma.actor.findFirst as jest.MockedFunction<
      typeof prisma.actor.findFirst
    >
    const mockMovie = prisma.movie.findFirst as jest.MockedFunction<
      typeof prisma.movie.findFirst
    >
    const mockPerformance = prisma.performance.findFirst as jest.MockedFunction<
      typeof prisma.performance.findFirst
    >
    const mockRatings = prisma.rating.findMany as jest.MockedFunction<
      typeof prisma.rating.findMany
    >

    mockActor.mockResolvedValue({
      id: "actor-id-1",
      name: "Anne Hathaway",
      slug: "anne-hathaway",
      imageUrl: null,
    })

    mockMovie.mockResolvedValue({
      id: "movie-id-1",
      title: "The Odyssey",
      year: 2026,
      slug: "the-odyssey-2026",
      indexingCohort: null,
      isFeaturette: false,
      posterUrl: null,
      tmdbRating: null,
    })

    mockPerformance.mockResolvedValue(null)
    mockRatings.mockResolvedValue([])

    const entries: ListEntryFrontmatter[] = [
      { actorSlug: "anne-hathaway", movieSlug: "the-odyssey-2026" },
    ]

    const enriched = await enrichListEntries(entries, "test-list")

    expect(enriched).toHaveLength(1)
    expect(enriched[0].hubPath).toBe("/movies/the-odyssey-2026/best-performances")
  })

  it("handles missing actor/movie gracefully", async () => {
    const mockActor = prisma.actor.findFirst as jest.MockedFunction<
      typeof prisma.actor.findFirst
    >
    const mockMovie = prisma.movie.findFirst as jest.MockedFunction<
      typeof prisma.movie.findFirst
    >

    mockActor.mockResolvedValue(null)
    mockMovie.mockResolvedValue(null)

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
