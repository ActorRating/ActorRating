import {
  ANON_PUBLIC_HTML_CACHE_CONTROL,
  hasSessionCookie,
  isPublicHtmlCachePath,
  SIGNED_IN_HTML_CACHE_CONTROL,
} from "@/lib/http/public-html-cache"

describe("public HTML cache helpers", () => {
  it("matches lists, stories, hubs, and rate pair paths", () => {
    expect(isPublicHtmlCachePath("/lists")).toBe(true)
    expect(isPublicHtmlCachePath("/lists/matt-damon-performances-ranked")).toBe(true)
    expect(isPublicHtmlCachePath("/stories")).toBe(true)
    expect(isPublicHtmlCachePath("/stories/some-story")).toBe(true)
    expect(isPublicHtmlCachePath("/movies/the-odyssey-2026/best-performances")).toBe(true)
    expect(isPublicHtmlCachePath("/rate/the-odyssey-2026/matt-damon")).toBe(true)
  })

  it("excludes rate index and unrelated surfaces", () => {
    expect(isPublicHtmlCachePath("/rate")).toBe(false)
    expect(isPublicHtmlCachePath("/movies/the-odyssey-2026")).toBe(false)
    expect(isPublicHtmlCachePath("/dashboard")).toBe(false)
    expect(isPublicHtmlCachePath("/api/ratings/community-stats")).toBe(false)
  })

  it("detects Auth.js session cookies", () => {
    expect(
      hasSessionCookie({
        get: (name) =>
          name === "__Secure-authjs.session-token" ? { value: "abc" } : undefined,
      }),
    ).toBe(true)
    expect(hasSessionCookie({ get: () => undefined })).toBe(false)
  })

  it("uses short s-maxage for anonymous and no-store for signed-in", () => {
    expect(ANON_PUBLIC_HTML_CACHE_CONTROL).toContain("s-maxage=60")
    expect(ANON_PUBLIC_HTML_CACHE_CONTROL).toContain("stale-while-revalidate")
    expect(SIGNED_IN_HTML_CACHE_CONTROL).toContain("no-store")
  })
})
