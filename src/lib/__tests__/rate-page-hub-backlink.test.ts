/**
 * @jest-environment node
 */

import { getRatePageInternalLinks } from "@/lib/rate-page-internal-links"

describe("rate page hub backlink", () => {
  it("links back to the enabled best-performances hub for that film", async () => {
    const prisma = {
      performance: { findMany: jest.fn().mockResolvedValue([]) },
      rating: { groupBy: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    }

    const links = await getRatePageInternalLinks(prisma as never, {
      actorId: "a1",
      movieId: "m1",
      actorName: "Matt Damon",
      actorSlug: "matt-damon",
      movieTitle: "The Odyssey",
      movieSlug: "the-odyssey-2026",
      movieYear: 2026,
      director: "Christopher Nolan",
      genre: "Adventure",
    })

    expect(links.entity).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          href: "/movies/the-odyssey-2026/best-performances",
          label: "Best performances in The Odyssey",
          subtitle: "Community ranking hub",
        }),
      ]),
    )
  })

  it("omits a hub backlink when the film is not an enabled hub", async () => {
    const prisma = {
      performance: { findMany: jest.fn().mockResolvedValue([]) },
      rating: { groupBy: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    }

    const links = await getRatePageInternalLinks(prisma as never, {
      actorId: "a1",
      movieId: "m1",
      actorName: "Leonardo DiCaprio",
      actorSlug: "leonardo-dicaprio",
      movieTitle: "Inception",
      movieSlug: "inception-2010",
      movieYear: 2010,
      director: "Christopher Nolan",
      genre: "Sci-Fi",
    })

    expect(
      links.entity.some((item) => item.href.includes("/best-performances")),
    ).toBe(false)
  })
})
