/**
 * @jest-environment node
 */

import { isAllowedShareImageUrl } from "@/lib/share/allowedImage"
import { buildDebateHook } from "@/lib/share/debateHook"
import { buildFaceOffCardSvg, buildFallbackFaceOffSvg, faceOffSideLines } from "@/lib/share/faceoffCardSvg"
import { buildScorecardSvg, criteriaFromTens } from "@/lib/share/scorecardSvg"
import { isPngBuffer, svgToPng } from "@/lib/share/svgToPng"
import { faceoffCardImageUrl, scorecardImageUrl } from "@/lib/share/cardUrls"

describe("share image allowlist", () => {
  it("allows TMDB and actorrating hosts only", () => {
    expect(isAllowedShareImageUrl("https://image.tmdb.org/t/p/w185/x.jpg")).toBe(true)
    expect(isAllowedShareImageUrl("https://actorrating.com/logo.png")).toBe(true)
    expect(isAllowedShareImageUrl("https://evil.example/ssrf")).toBe(false)
    expect(isAllowedShareImageUrl("file:///etc/passwd")).toBe(false)
  })
})

describe("scorecard SVG + PNG", () => {
  const debate = buildDebateHook(8.7, 7.5, 4)

  it("includes canonical criteria labels and the debate hook", () => {
    const svg = buildScorecardSvg(
      {
        actorName: "Cillian Murphy",
        roleName: "J. Robert Oppenheimer",
        movieTitle: "Oppenheimer",
        movieYear: 2023,
        portraitDataUrl: null,
        mode: "personal",
        overall10: 8.7,
        criteria: criteriaFromTens({
          emotionalRangeDepth: 9.1,
          characterBelievability: 8.8,
          technicalSkill: 8.4,
          screenPresence: 8.9,
          chemistryInteraction: 8.2,
        }),
        communityOverall10: 7.5,
        communityCount: 4,
        debate,
      },
      "portrait",
    )
    expect(svg).toContain("Emotional Range &amp; Depth")
    expect(svg).toContain("Character Believability")
    expect(svg).toContain("Technical Skill")
    expect(svg).toContain("Screen Presence")
    expect(svg).toContain("Chemistry &amp; Interaction")
    expect(svg).toContain("+1.2 ABOVE COMMUNITY")
    expect(svg).not.toContain("Higher than Community")
    expect(svg).toContain("CM")
    expect(svg).not.toMatch(/best|biggest|IMDb of acting/i)
  })

  it("shows the first-to-rate prompt without fabricating a community score", () => {
    const svg = buildScorecardSvg(
      {
        actorName: "Unknown Actor",
        roleName: null,
        movieTitle: "New Film",
        movieYear: 2026,
        portraitDataUrl: null,
        mode: "unrated",
        overall10: null,
        criteria: criteriaFromTens({}),
        communityOverall10: null,
        communityCount: 1,
        debate: null,
      },
      "og",
    )
    expect(svg).toContain("Be among the first to rate")
    expect(svg).not.toContain("Community 0")
  })

  it("rasterizes portrait and OG scorecards to PNG magic bytes", () => {
    const model = {
      actorName: "Cillian Murphy",
      roleName: "J. Robert Oppenheimer",
      movieTitle: "Oppenheimer",
      movieYear: 2023,
      portraitDataUrl: null,
      mode: "personal" as const,
      overall10: 8.7,
      criteria: criteriaFromTens({
        emotionalRangeDepth: 9.1,
        characterBelievability: 8.8,
        technicalSkill: 8.4,
        screenPresence: 8.9,
        chemistryInteraction: 8.2,
      }),
      communityOverall10: 7.5,
      communityCount: 4,
      debate,
    }
    const portrait = svgToPng(buildScorecardSvg(model, "portrait"), 1080)
    const og = svgToPng(buildScorecardSvg(model, "og"), 1200)
    expect(isPngBuffer(portrait)).toBe(true)
    expect(isPngBuffer(og)).toBe(true)
    expect(portrait.length).toBeGreaterThan(1000)
    expect(og.length).toBeGreaterThan(1000)
  })
})

describe("face-off SVG + PNG", () => {
  it("rasterizes a 1v1 verdict card to PNG", () => {
    const svg = buildFaceOffCardSvg(
      {
        left: {
          name: "Cillian Murphy",
          roleName: "Oppenheimer",
          filmTitle: "Oppenheimer",
          year: 2023,
          portraitDataUrl: null,
          picked: true,
        },
        right: {
          name: "Robert Downey Jr.",
          roleName: "Lewis Strauss",
          filmTitle: "Oppenheimer",
          year: 2023,
          portraitDataUrl: null,
          picked: false,
        },
        userPick: "left",
        leftPct: 62,
        rightPct: 38,
        voteCount: 20,
        mode: "performance",
      },
      "og",
    )
    expect(svg).toContain("VS")
    expect(svg).toContain("62%")
    expect(svg).toContain("Cillian Murphy wins")
    const png = svgToPng(svg, 1200)
    expect(isPngBuffer(png)).toBe(true)
  })

  it("omits duplicate generic Face-Off subtitles when role and film are missing", () => {
    const fallbackOg = buildFallbackFaceOffSvg("og")
    const fallbackStory = buildFallbackFaceOffSvg("story")
    expect(fallbackOg).not.toMatch(/>Face-Off</)
    expect(fallbackStory).not.toMatch(/>Face-Off</)
    expect(faceOffSideLines({
      name: "Helena Bonham Carter",
      roleName: null,
      filmTitle: null,
      year: null,
      subtitle: "Face-Off",
      portraitDataUrl: null,
      picked: false,
    })).toEqual({ primary: "", secondary: "" })
  })

  it("uses role and film lines once each and skips identical captions", () => {
    expect(faceOffSideLines({
      name: "Helena Bonham Carter",
      roleName: "Marla Singer",
      filmTitle: "Fight Club",
      year: 1999,
      portraitDataUrl: null,
      picked: false,
    })).toEqual({ primary: "as Marla Singer", secondary: "Fight Club (1999)" })

    expect(faceOffSideLines({
      name: "Helena Bonham Carter",
      roleName: "Fight Club",
      filmTitle: "Fight Club",
      year: null,
      portraitDataUrl: null,
      picked: false,
    })).toEqual({ primary: "as Fight Club", secondary: "" })
  })

  it("renders long actor names in full on OG and story cards", () => {
    const model = {
      left: {
        name: "Helena Bonham Carter",
        roleName: "Marla Singer",
        filmTitle: "Fight Club",
        year: 1999,
        portraitDataUrl: null,
        picked: true,
      },
      right: {
        name: "Daniel Day-Lewis",
        roleName: "Daniel Plainview",
        filmTitle: "There Will Be Blood",
        year: 2007,
        portraitDataUrl: null,
        picked: false,
      },
      userPick: "left" as const,
      leftPct: 58,
      rightPct: 42,
      voteCount: 12,
      mode: "performance" as const,
    }
    for (const size of ["og", "story"] as const) {
      const svg = buildFaceOffCardSvg(model, size)
      const text = svg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
      expect(text).toContain("Helena Bonham Carter")
      expect(text).toContain("Daniel Day-Lewis")
      expect(svg).not.toContain("Helena Bonham Car…")
      expect(svg).not.toContain("Daniel Day-Lew…")
      expect(svg).not.toMatch(/>Face-Off</)
    }

    const downey = buildFaceOffCardSvg(
      {
        ...model,
        right: {
          name: "Robert Downey Jr.",
          roleName: "Tony Stark",
          filmTitle: "Iron Man 3",
          year: 2013,
          portraitDataUrl: null,
          picked: false,
        },
      },
      "story",
    )
    expect(downey.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).toContain("Robert Downey Jr.")
    expect(downey).not.toContain("Robert Downey…")
  })
})

describe("card URL helpers", () => {
  const originalBase = process.env.NEXT_PUBLIC_BASE_URL
  beforeEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://actorrating.com"
  })
  afterEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = originalBase
  })

  it("builds scorecard and face-off OG URLs", () => {
    expect(scorecardImageUrl({ movie: "oppenheimer-2023", actor: "cillian-murphy", size: "og" })).toBe(
      "https://actorrating.com/api/og/scorecard?size=og&movie=oppenheimer-2023&actor=cillian-murphy",
    )
    expect(faceoffCardImageUrl({ shareId: "abc123", size: "og" })).toBe(
      "https://actorrating.com/api/og/faceoff?size=og&shareId=abc123",
    )
  })
})
