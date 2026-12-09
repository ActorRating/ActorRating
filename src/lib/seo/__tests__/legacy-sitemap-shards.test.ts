/**
 * @jest-environment node
 */

import {
  isLegacyActorMovieSitemapPath,
  isLegacyActorMovieSitemapShard,
} from "@/lib/seo/legacy-sitemap-shards"

describe("legacy actor/movie sitemap shards", () => {
  it("detects actors-N / movies-N filenames", () => {
    expect(isLegacyActorMovieSitemapShard("actors-1.xml")).toBe(true)
    expect(isLegacyActorMovieSitemapShard("movies-5.xml")).toBe(true)
    expect(isLegacyActorMovieSitemapShard("actors-12.xml")).toBe(true)
    expect(isLegacyActorMovieSitemapShard("performances-1.xml")).toBe(false)
    expect(isLegacyActorMovieSitemapShard("priority.xml")).toBe(false)
    expect(isLegacyActorMovieSitemapShard("actors.xml")).toBe(false)
  })

  it("detects /sitemaps/ paths", () => {
    expect(isLegacyActorMovieSitemapPath("/sitemaps/actors-1.xml")).toBe(true)
    expect(isLegacyActorMovieSitemapPath("/sitemaps/movies-3.xml")).toBe(true)
    expect(isLegacyActorMovieSitemapPath("/sitemaps/performances-1.xml")).toBe(
      false,
    )
    expect(isLegacyActorMovieSitemapPath("/actors/edward-norton")).toBe(false)
  })
})
