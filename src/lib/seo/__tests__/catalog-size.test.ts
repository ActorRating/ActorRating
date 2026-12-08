import {
  formatCatalogSizeMetaDescription,
  formatCatalogSizePhrase,
} from "@/lib/seo/catalog-size-copy"

describe("catalog size copy", () => {
  it("labels counts as catalog size and includes community-rated count", () => {
    const phrase = formatCatalogSizePhrase({
      performanceCount: 570_000,
      actorCount: 208_000,
      communityRatedPerformanceCount: 1_240,
    })
    expect(phrase).toBe("Catalog: 570K+ performances and 208K+ actors · 1.2K+ community-rated")
    expect(phrase.startsWith("Catalog:")).toBe(true)
  })

  it("builds meta description from catalog phrase", () => {
    const description = formatCatalogSizeMetaDescription({
      performanceCount: 12_345,
      actorCount: 4_200,
      communityRatedPerformanceCount: 89,
    })
    expect(description).toContain("Catalog: 12K+ performances and 4.2K+ actors · 89+ community-rated")
    expect(description).toContain("Quick single-slider")
  })
})
