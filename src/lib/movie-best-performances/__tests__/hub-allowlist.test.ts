/**
 * @jest-environment node
 */

import {
  HUB_ENABLED_SLUGS,
  HUB_MIN_QUALIFYING_ROLES,
  HUB_MIN_SIGNED_IN_RATINGS_PER_ROLE,
  findHubPathInFilmography,
  getHubQualifyingRoleCount,
  hubBestPerformancesPath,
  isHubEnabled,
  isHubEnabledSlug,
  isHubOverrideSlug,
  listEligibleHubMovies,
  listEnabledHubPaths,
  listEnabledHubSlugs,
  meetsHubRoleThreshold,
} from "@/lib/movie-best-performances/hub-allowlist"
import { loadMovieBestPerformancesHub } from "@/lib/movie-best-performances/load-hub"

describe("hub allowlist / data-driven enablement", () => {
  it("keeps Odyssey as a manual override and documents the threshold", () => {
    expect(HUB_ENABLED_SLUGS).toEqual(["the-odyssey-2026"])
    expect(HUB_MIN_QUALIFYING_ROLES).toBe(3)
    expect(HUB_MIN_SIGNED_IN_RATINGS_PER_ROLE).toBe(3)
    expect(isHubOverrideSlug("the-odyssey-2026")).toBe(true)
    expect(isHubOverrideSlug("inception-2010")).toBe(false)
    expect(meetsHubRoleThreshold(2)).toBe(false)
    expect(meetsHubRoleThreshold(3)).toBe(true)
  })

  it("sync helpers use override when no enabled set is passed", () => {
    expect(isHubEnabledSlug("the-odyssey-2026")).toBe(true)
    expect(isHubEnabledSlug("inception-2010")).toBe(false)
    expect(hubBestPerformancesPath("the-odyssey-2026")).toBe(
      "/movies/the-odyssey-2026/best-performances",
    )
    expect(hubBestPerformancesPath("inception-2010")).toBeNull()
  })

  it("lists every enabled hub path (override default; accepts DB-resolved slugs)", () => {
    expect(listEnabledHubPaths()).toEqual(
      HUB_ENABLED_SLUGS.map((slug) => `/movies/${slug}/best-performances`),
    )
    expect(listEnabledHubPaths(["heat-1995", "the-odyssey-2026"])).toEqual([
      "/movies/heat-1995/best-performances",
      "/movies/the-odyssey-2026/best-performances",
    ])
  })

  it("sync helpers respect an explicit enabled set (DB-driven)", () => {
    const enabled = new Set(["inception-2010"])
    expect(isHubEnabledSlug("inception-2010", enabled)).toBe(true)
    expect(isHubEnabledSlug("the-odyssey-2026", enabled)).toBe(false)
    expect(hubBestPerformancesPath("inception-2010", enabled)).toBe(
      "/movies/inception-2010/best-performances",
    )
    expect(hubBestPerformancesPath("the-odyssey-2026", enabled)).toBeNull()
  })

  it("finds a hub path from filmography using the enabled set", () => {
    const enabled = new Set(["the-odyssey-2026"])
    expect(
      findHubPathInFilmography(
        [
          { slug: "inception-2010" },
          { slug: "the-odyssey-2026" },
          { slug: null },
        ],
        enabled,
      ),
    ).toBe("/movies/the-odyssey-2026/best-performances")
    expect(
      findHubPathInFilmography([{ slug: "inception-2010" }], enabled),
    ).toBeNull()
    expect(findHubPathInFilmography([], enabled)).toBeNull()
  })

  it("wires crawlable hub hrefs into movie page, methodology, and crawl shell sources", () => {
    const fs = require("fs") as typeof import("fs")
    const path = require("path") as typeof import("path")
    const root = path.join(__dirname, "..", "..", "..", "..")
    const moviePage = fs.readFileSync(
      path.join(root, "src/app/movies/[slug]/page.tsx"),
      "utf-8",
    )
    const methodology = fs.readFileSync(
      path.join(root, "src/app/methodology/page.tsx"),
      "utf-8",
    )
    const crawlShell = fs.readFileSync(
      path.join(root, "src/components/seo/ActorPageCrawlShell.tsx"),
      "utf-8",
    )
    const hubLink = fs.readFileSync(
      path.join(root, "src/components/seo/MovieHubCrawlLink.tsx"),
      "utf-8",
    )
    expect(moviePage).toContain("MovieHubCrawlLink")
    expect(moviePage).toContain("isHubEnabled")
    expect(moviePage).toContain("cast performances")
    expect(hubLink).toContain("See the community ranking of performances in this film")
    expect(methodology).toContain("/movies/the-odyssey-2026/best-performances")
    expect(crawlShell).toContain("hubPath")
    expect(crawlShell).toContain("See the community ranking of performances in this film")
  })

  it("movie layout no longer emits metadata; hub page clears canonical on disabled", () => {
    const fs = require("fs") as typeof import("fs")
    const path = require("path") as typeof import("path")
    const root = path.join(__dirname, "..", "..", "..", "..")
    const layout = fs.readFileSync(
      path.join(root, "src/app/movies/[slug]/layout.tsx"),
      "utf-8",
    )
    const hubPage = fs.readFileSync(
      path.join(root, "src/app/movies/[slug]/best-performances/page.tsx"),
      "utf-8",
    )
    expect(layout).not.toContain("generateMetadata")
    expect(layout).not.toMatch(/alternates:\s*\{\s*canonical/)
    // Disabled hubs: metadata returns Not Found without calling notFound() /
    // without setting alternates.canonical (page body still notFound()).
    expect(hubPage).toMatch(/if\s*\(!\(await isHubEnabled[\s\S]*?return\s*\{[\s\S]*?title:\s*"Not Found"/)
    expect(hubPage).toContain('robots: { index: false, follow: false }')
  })

  it("non-enabled slug returns null from load-hub after eligibility miss", async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ qualifyingRoleCount: 1 }]),
      movie: { findFirst: jest.fn() },
      performance: { findMany: jest.fn() },
      rating: { findMany: jest.fn() },
    }

    const result = await loadMovieBestPerformancesHub(
      prisma as never,
      "inception-2010",
    )

    expect(result).toBeNull()
    expect(prisma.$queryRaw).toHaveBeenCalled()
    expect(prisma.movie.findFirst).not.toHaveBeenCalled()
    expect(prisma.performance.findMany).not.toHaveBeenCalled()
    expect(prisma.rating.findMany).not.toHaveBeenCalled()
  })

  it("override slug skips the role-count gate and loads the movie", async () => {
    const prisma = {
      $queryRaw: jest.fn(),
      movie: {
        findFirst: jest.fn().mockResolvedValue({
          id: "m1",
          title: "The Odyssey",
          year: 2026,
          slug: "the-odyssey-2026",
          posterUrl: null,
          isFeaturette: false,
        }),
      },
      performance: { findMany: jest.fn().mockResolvedValue([]) },
      rating: { findMany: jest.fn().mockResolvedValue([]) },
    }

    const result = await loadMovieBestPerformancesHub(
      prisma as never,
      "the-odyssey-2026",
    )

    expect(result).not.toBeNull()
    expect(result?.movie.slug).toBe("the-odyssey-2026")
    // Override short-circuits before the qualifying-role query.
    expect(prisma.$queryRaw).not.toHaveBeenCalled()
  })

  it("listEligibleHubMovies maps qualifyingRoleCount and filters by threshold", async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          slug: "the-odyssey-2026",
          title: "The Odyssey",
          year: 2026,
          qualifyingRoleCount: 6,
        },
      ]),
    }

    const rows = await listEligibleHubMovies(prisma as never)
    expect(rows).toEqual([
      {
        slug: "the-odyssey-2026",
        title: "The Odyssey",
        year: 2026,
        qualifyingRoleCount: 6,
      },
    ])
  })

  it("listEnabledHubSlugs unions override with DB-eligible", async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          slug: "heat-1995",
          title: "Heat",
          year: 1995,
          qualifyingRoleCount: 4,
        },
      ]),
    }

    const slugs = await listEnabledHubSlugs(prisma as never)
    expect(slugs).toEqual(["heat-1995", "the-odyssey-2026"])
  })

  it("isHubEnabled uses DB count when slug is not an override", async () => {
    const prismaLow = {
      $queryRaw: jest.fn().mockResolvedValue([{ qualifyingRoleCount: 2 }]),
    }
    const prismaHigh = {
      $queryRaw: jest.fn().mockResolvedValue([{ qualifyingRoleCount: 3 }]),
    }

    expect(await isHubEnabled(prismaLow as never, "inception-2010")).toBe(false)
    expect(await isHubEnabled(prismaHigh as never, "inception-2010")).toBe(true)
    expect(await getHubQualifyingRoleCount(prismaHigh as never, "inception-2010")).toBe(
      3,
    )
  })

  it("hub loader excludes roles with fewer than 3 signed-in ratings from ranking", async () => {
    const prisma = {
      $queryRaw: jest.fn(),
      movie: {
        findFirst: jest.fn().mockResolvedValue({
          id: "m1",
          title: "The Odyssey",
          year: 2026,
          slug: "the-odyssey-2026",
          posterUrl: null,
          isFeaturette: false,
        }),
      },
      performance: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "p-thin",
            actorId: "a-thin",
            movieId: "m1",
            character: "Thin",
            tier: "LEAD",
            order: 0,
            userId: "uuid-from-auth-users",
            createdAt: new Date("2026-01-01"),
            seededAggregateScore: null,
            actor: {
              id: "a-thin",
              name: "Thin Sample",
              slug: "thin-sample",
              imageUrl: null,
            },
          },
          {
            id: "p-ok",
            actorId: "a-ok",
            movieId: "m1",
            character: "Ok",
            tier: "SUPPORTING",
            order: 1,
            userId: "uuid-from-auth-users",
            createdAt: new Date("2026-01-01"),
            seededAggregateScore: null,
            actor: {
              id: "a-ok",
              name: "Ok Sample",
              slug: "ok-sample",
              imageUrl: null,
            },
          },
        ]),
      },
      rating: {
        findMany: jest.fn().mockResolvedValue([
          // 1 signed-in rating for thin role
          {
            actorId: "a-thin",
            emotionalRangeDepth: 94,
            characterBelievability: 94,
            technicalSkill: 94,
            screenPresence: 94,
            chemistryInteraction: 94,
          },
          // 3 signed-in ratings for qualifying role
          ...Array.from({ length: 3 }, () => ({
            actorId: "a-ok",
            emotionalRangeDepth: 80,
            characterBelievability: 80,
            technicalSkill: 80,
            screenPresence: 80,
            chemistryInteraction: 80,
          })),
        ]),
      },
    }

    const hub = await loadMovieBestPerformancesHub(
      prisma as never,
      "the-odyssey-2026",
    )
    expect(hub).not.toBeNull()
    expect(hub!.totalSignedInRatings).toBe(4)
    expect(hub!.rankedLeadsAndSupporting.map((r) => r.actorName)).toEqual([
      "Ok Sample",
    ])
    expect(hub!.rankedLeadsAndSupporting[0].count).toBe(3)
  })

  it("eligibility SQL uses EXISTS so duplicate Performance rows cannot inflate counts", async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ qualifyingRoleCount: 0 }]),
    }
    await getHubQualifyingRoleCount(prisma as never, "inception-2010")
    await listEligibleHubMovies(prisma as never)

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2)
    for (const call of prisma.$queryRaw.mock.calls) {
      // Prisma tagged templates: strings array then interpolated values.
      const strings = call[0] as TemplateStringsArray | string[]
      const sql = Array.isArray(strings) ? strings.join("?") : String(strings)
      expect(sql).toMatch(/EXISTS/i)
      // Must not JOIN Performance in the Rating scan (that multiplied rows).
      expect(sql).not.toMatch(
        /FROM\s+"Rating"\s+r\s+JOIN\s+"Performance"/i,
      )
    }
  })
})
