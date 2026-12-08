import { siteOgImageMeta, siteOgImageUrl } from "@/lib/seo/og-site-url"

describe("siteOgImageUrl", () => {
  const originalBase = process.env.NEXT_PUBLIC_BASE_URL

  beforeEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://actorrating.com"
  })

  afterEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = originalBase
  })

  it("builds actorrating.com OG URLs for page templates", () => {
    expect(siteOgImageUrl("lists")).toBe("https://actorrating.com/api/og/site?type=lists")
    expect(siteOgImageUrl("stories")).toBe("https://actorrating.com/api/og/site?type=stories")
    expect(siteOgImageUrl("list", { slug: "matt-damon-performances-ranked" })).toBe(
      "https://actorrating.com/api/og/site?type=list&slug=matt-damon-performances-ranked",
    )
    expect(siteOgImageUrl("hub", { slug: "the-odyssey-2026" })).toBe(
      "https://actorrating.com/api/og/site?type=hub&slug=the-odyssey-2026",
    )
    expect(
      siteOgImageUrl("rate", { movie: "the-odyssey-2026", actor: "matt-damon" }),
    ).toBe(
      "https://actorrating.com/api/og/site?type=rate&movie=the-odyssey-2026&actor=matt-damon",
    )
  })

  it("includes 1200x630 dimensions in metadata objects", () => {
    const meta = siteOgImageMeta("lists", {}, "Lists")
    expect(meta).toEqual({
      url: "https://actorrating.com/api/og/site?type=lists",
      width: 1200,
      height: 630,
      alt: "Lists",
    })
  })
})
