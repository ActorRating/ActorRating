/**
 * @jest-environment node
 */

import {
  checkRatePageLdMatchesVisible,
  extractLdJsonScripts,
  parseVisibleCommunityScore,
} from "@/lib/seo/ld-page-match"

const taxiVisibleHtml = `
<html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Person","name":"Robert De Niro"},{"@type":"Movie","name":"Taxi Driver","aggregateRating":{"@type":"AggregateRating","ratingValue":"9.8","ratingCount":"5","bestRating":10,"worstRating":0}}]}</script>
</head><body>
<p>Community scores currently sit near 9.6/10, which places the work among stronger rated turns.</p>
<p>Only 2 community ratings have landed so far, so treat the average as an early read. The headline community average is 9.6/10 across Emotional Range.</p>
</body></html>
`

const taxiFixedHtml = `
<html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Person","name":"Robert De Niro"},{"@type":"Movie","name":"Taxi Driver"}]}</script>
</head><body>
<p>Community scores currently sit near 9.6/10, which places the work among stronger rated turns.</p>
<p>Only 2 community ratings have landed so far, so treat the average as an early read. The headline community average is 9.6/10 across Emotional Range.</p>
</body></html>
`

const jokerMismatchHtml = `
<html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Movie","name":"Joker","aggregateRating":{"@type":"AggregateRating","ratingValue":"8","ratingCount":"4"}}]}</script>
</head><body>
<p>Only 3 community ratings have landed so far. The headline community average is 8.3/10 across Emotional Range.</p>
</body></html>
`

describe("parseVisibleCommunityScore", () => {
  it("reads Taxi Driver editorial numbers", () => {
    expect(parseVisibleCommunityScore(taxiVisibleHtml)).toEqual({
      avg10: 9.6,
      count: 2,
    })
  })

  it("reads Joker editorial numbers", () => {
    expect(parseVisibleCommunityScore(jokerMismatchHtml)).toEqual({
      avg10: 8.3,
      count: 3,
    })
  })
})

describe("extractLdJsonScripts", () => {
  it("parses ld+json blocks", () => {
    const docs = extractLdJsonScripts(taxiFixedHtml)
    expect(docs).toHaveLength(1)
    expect((docs[0] as { "@graph": unknown[] })["@graph"]).toHaveLength(2)
  })
})

describe("checkRatePageLdMatchesVisible", () => {
  it("fails legacy Taxi Driver mismatch (Movie AggregateRating)", () => {
    const r = checkRatePageLdMatchesVisible(
      "/rate/taxi-driver-1976/robert-de-niro",
      taxiVisibleHtml,
    )
    expect(r.ok).toBe(false)
    expect(r.errors.some((e) => /Movie AggregateRating present/i.test(e))).toBe(
      true,
    )
    expect(r.errors.some((e) => /ratingValue/i.test(e))).toBe(true)
    expect(r.errors.some((e) => /ratingCount/i.test(e))).toBe(true)
  })

  it("fails Joker mismatch", () => {
    const r = checkRatePageLdMatchesVisible(
      "/rate/joker-2019/joaquin-phoenix",
      jokerMismatchHtml,
    )
    expect(r.ok).toBe(false)
    expect(r.visible).toEqual({ avg10: 8.3, count: 3 })
  })

  it("passes when Movie AggregateRating is omitted", () => {
    const r = checkRatePageLdMatchesVisible(
      "/rate/taxi-driver-1976/robert-de-niro",
      taxiFixedHtml,
    )
    expect(r.ok).toBe(true)
    expect(r.movieAggregates).toEqual([])
    expect(r.visible).toEqual({ avg10: 9.6, count: 2 })
  })
})
