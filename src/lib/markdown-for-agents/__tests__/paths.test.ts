/**
 * @jest-environment node
 */

import {
  bestPerformancesSlug,
  isMarkdownNegotiatedPath,
  isProbablyStaticAsset,
  normalizePathname,
} from "@/lib/markdown-for-agents/paths"

describe("markdown-for-agents paths", () => {
  it("normalizes trailing slashes", () => {
    expect(normalizePathname("/lists/")).toBe("/lists")
    expect(normalizePathname("/")).toBe("/")
  })

  it("recognizes negotiated routes", () => {
    expect(isMarkdownNegotiatedPath("/")).toBe(true)
    expect(isMarkdownNegotiatedPath("/lists")).toBe(true)
    expect(isMarkdownNegotiatedPath("/lists/how-to-rate-an-acting-performance")).toBe(
      true,
    )
    expect(isMarkdownNegotiatedPath("/methodology")).toBe(true)
    expect(isMarkdownNegotiatedPath("/about")).toBe(true)
    expect(
      isMarkdownNegotiatedPath("/movies/the-odyssey-2026/best-performances"),
    ).toBe(true)
  })

  it("rejects non-negotiated routes", () => {
    expect(isMarkdownNegotiatedPath("/discover")).toBe(false)
    expect(isMarkdownNegotiatedPath("/movies/the-odyssey-2026")).toBe(false)
    expect(isMarkdownNegotiatedPath("/rate/the-odyssey-2026/matt-damon")).toBe(
      false,
    )
  })

  it("detects static assets by extension", () => {
    expect(isProbablyStaticAsset("/llms.txt")).toBe(true)
    expect(isProbablyStaticAsset("/og-default.png")).toBe(true)
    expect(isProbablyStaticAsset("/does-not-exist")).toBe(false)
  })

  it("parses best-performances slug", () => {
    expect(
      bestPerformancesSlug("/movies/the-odyssey-2026/best-performances"),
    ).toBe("the-odyssey-2026")
    expect(bestPerformancesSlug("/lists")).toBeNull()
  })
})
