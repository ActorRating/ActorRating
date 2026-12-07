/**
 * @jest-environment node
 */

import { MARKDOWN_CONTENT_TYPE } from "@/lib/markdown-for-agents/headers"
import { markdownNotFoundBody } from "@/lib/markdown-for-agents/not-found"
import { resolveMarkdownForPath } from "@/lib/markdown-for-agents/resolve"

describe("resolveMarkdownForPath", () => {
  it("returns home, lists, methodology, and about markdown", async () => {
    const home = await resolveMarkdownForPath("/")
    expect(home.status).toBe(200)
    expect(home.body).toContain("# ActorRating")
    expect(home.body).toContain("/methodology")

    const lists = await resolveMarkdownForPath("/lists")
    expect(lists.status).toBe(200)
    expect(lists.body).toContain("# Lists")
    expect(lists.body.length).toBeGreaterThan(20)

    const methodology = await resolveMarkdownForPath("/methodology")
    expect(methodology.status).toBe(200)
    expect(methodology.body).toContain("signed-in ratings only")

    const about = await resolveMarkdownForPath("/about")
    expect(about.status).toBe(200)
    expect(about.body).toContain("# About ActorRating")
  })

  it("returns a published list body from content/lists", async () => {
    const result = await resolveMarkdownForPath(
      "/lists/how-to-rate-an-acting-performance",
    )
    expect(result.status).toBe(200)
    expect(result.body).toContain("# How to Rate an Acting Performance")
    expect(result.body).toContain("/methodology")
  })

  it("404s unknown list slugs and non-negotiated paths", async () => {
    const missingList = await resolveMarkdownForPath("/lists/does-not-exist-slug")
    expect(missingList.status).toBe(404)
    expect(missingList.body.length).toBeGreaterThanOrEqual(20)
    expect(missingList.body).toContain("/llms.txt")
    expect(missingList.body).toContain("/sitemap.xml")

    const other = await resolveMarkdownForPath("/does-not-exist")
    expect(other.status).toBe(404)
    expect(other.body).toContain("/llms.txt")
    expect(other.body).toContain("/sitemap.xml")
  })

  it("404 markdown body meets the minimum length and link requirements", () => {
    const body = markdownNotFoundBody("/does-not-exist")
    expect(body.length).toBeGreaterThanOrEqual(20)
    expect(body).toMatch(/llms\.txt/)
    expect(body).toMatch(/sitemap\.xml/)
  })

  it("exports markdown content-type constant", () => {
    expect(MARKDOWN_CONTENT_TYPE).toBe("text/markdown; charset=utf-8")
  })
})
