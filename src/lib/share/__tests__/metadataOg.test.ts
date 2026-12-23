import { faceoffOgImageMeta, scorecardOgImageMeta } from "@/lib/share/cardUrls"

describe("dynamic OG metadata URLs", () => {
  const originalBase = process.env.NEXT_PUBLIC_BASE_URL

  beforeEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://actorrating.com"
  })

  afterEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = originalBase
  })

  it("points rate pages at the 1200x630 scorecard PNG", () => {
    expect(scorecardOgImageMeta({ movie: "oppenheimer-2023", actor: "cillian-murphy" }, "Rate")).toEqual({
      url: "https://actorrating.com/api/og/scorecard?size=og&movie=oppenheimer-2023&actor=cillian-murphy",
      width: 1200,
      height: 630,
      alt: "Rate",
    })
  })

  it("points /r pages at the rating scorecard PNG", () => {
    expect(scorecardOgImageMeta({ ratingId: "demo-123" }, "Share").url).toBe(
      "https://actorrating.com/api/og/scorecard?size=og&ratingId=demo-123",
    )
  })

  it("points face-off matchups at the verdict PNG", () => {
    expect(faceoffOgImageMeta("abc123", "A vs B")).toEqual({
      url: "https://actorrating.com/api/og/faceoff?size=og&shareId=abc123",
      width: 1200,
      height: 630,
      alt: "A vs B",
    })
  })
})
