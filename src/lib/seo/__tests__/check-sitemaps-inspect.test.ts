/**
 * @jest-environment node
 */

import {
  inspectHtmlForSitemapCheck,
  isAllowedSitemapIndexChild,
} from "@/lib/seo/sitemap-page-check"

describe("check-sitemaps HTML inspection", () => {
  it("detects noindex and requires self-canonical", () => {
    const html = `<html><head>
      <meta name="robots" content="noindex, follow"/>
      <link rel="canonical" href="https://actorrating.com/rate/a/b"/>
    </head></html>`
    const r = inspectHtmlForSitemapCheck(html, "https://actorrating.com/rate/a/b")
    expect(r.noindex).toBe(true)
    expect(r.selfCanonical).toBe(true)
  })

  it("passes when indexable with matching canonical", () => {
    const html = `<html><head>
      <link rel="canonical" href="https://actorrating.com/methodology"/>
    </head></html>`
    const r = inspectHtmlForSitemapCheck(html, "https://actorrating.com/methodology")
    expect(r.noindex).toBe(false)
    expect(r.selfCanonical).toBe(true)
  })

  it("fails self-canonical when href differs", () => {
    const html = `<html><head>
      <link rel="canonical" href="https://actorrating.com/other"/>
    </head></html>`
    const r = inspectHtmlForSitemapCheck(html, "https://actorrating.com/methodology")
    expect(r.selfCanonical).toBe(false)
  })

  it("allows only indexable-only child sitemap names", () => {
    expect(isAllowedSitemapIndexChild("priority.xml")).toBe(true)
    expect(isAllowedSitemapIndexChild("performances-1.xml")).toBe(true)
    expect(isAllowedSitemapIndexChild("lists.xml")).toBe(true)
    expect(isAllowedSitemapIndexChild("static.xml")).toBe(true)
    expect(isAllowedSitemapIndexChild("actors-1.xml")).toBe(false)
    expect(isAllowedSitemapIndexChild("movies-2.xml")).toBe(false)
    expect(isAllowedSitemapIndexChild("performances-2.xml")).toBe(true)
  })
})
