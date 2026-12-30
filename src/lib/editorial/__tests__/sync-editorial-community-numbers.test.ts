import { syncEditorialCommunityNumbers } from "@/lib/editorial/sync-editorial-community-numbers"
import { buildTemplateEditorial } from "@/lib/editorial/performance-editorial-template"
import type { PerformanceFactsPack } from "@/lib/editorial/performance-facts"
import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
  computeCommunityStatsFromRatings,
  type CommunityRatingDims,
} from "@/lib/ratings/community-stats"

const sections = {
  overview:
    "Robert De Niro as Travis Bickle in Taxi Driver (1976) gives raters a clear craft target. Community scores currently sit near 9.6/10, which places the work among stronger rated turns.",
  scoreAnalysis: "The radar lean is clearest in Screen Presence.",
  communityTake:
    "Only 2 community ratings have landed so far, so treat the average as an early read rather than a locked verdict. The headline community average is 9.6/10 across Emotional Range & Depth, Character Believability, Technical Skill, Screen Presence, and Chemistry & Interaction. If your rating diverges from the pack, the dimension sliders are the best way to show where you part company.",
  notableMoments: "Watch for craft tells without spoiling story turns.",
}

function dims(values: Partial<CommunityRatingDims> & { all?: number }): CommunityRatingDims {
  const all = values.all
  return {
    emotionalRangeDepth: values.emotionalRangeDepth ?? all ?? 80,
    characterBelievability: values.characterBelievability ?? all ?? 80,
    technicalSkill: values.technicalSkill ?? all ?? 80,
    screenPresence: values.screenPresence ?? all ?? 80,
    chemistryInteraction: values.chemistryInteraction ?? all ?? 80,
  }
}

function staleFacts(overrides: Partial<PerformanceFactsPack> = {}): PerformanceFactsPack {
  return {
    actorName: "Leonardo DiCaprio",
    actorSlug: "leonardo-dicaprio",
    movieTitle: "The Revenant",
    movieYear: 2015,
    movieSlug: "the-revenant-2015",
    director: "Alejandro González Iñárritu",
    genres: ["Adventure"],
    character: "Hugh Glass",
    tier: "LEAD",
    ratingCount: 1,
    avg10: 9.5,
    dimensions: {
      emotionalRangeDepth: 9.5,
      characterBelievability: 9.5,
      technicalSkill: 9.5,
      screenPresence: 9.5,
      chemistryInteraction: 9.5,
    },
    strongestDimensions: ["Emotional Range & Depth", "Character Believability"],
    weakestDimensions: ["Emotional Range & Depth", "Character Believability"],
    relatedPerformanceLabels: [],
    ...overrides,
  }
}

function notesBlob(sections: {
  overview: string
  scoreAnalysis: string
  communityTake: string
  notableMoments: string
}): string {
  return [sections.overview, sections.scoreAnalysis, sections.communityTake, sections.notableMoments].join(
    " ",
  )
}

function parseNotesClaims(text: string): {
  count: number | null
  avg10: number | null
  dimensions: Record<string, number | null>
} {
  let count: number | null = null
  const only = text.match(/Only\s+(\d+)\s+community ratings?\s+ha(?:s|ve)\s+landed/i)
  if (only) count = Number(only[1])
  else {
    const withN = text.match(/With\s+(\d+)\s+community ratings/i)
    if (withN) count = Number(withN[1])
    else if (/No signed community ratings are recorded yet/i.test(text)) count = 0
  }

  let avg10: number | null = null
  const headline = text.match(/headline community average is\s+(\d+(?:\.\d+)?)\s*\/\s*10/i)
  if (headline) avg10 = Number(headline[1])
  else {
    const near = text.match(/Community scores currently sit (?:near|around)\s+(\d+(?:\.\d+)?)\s*\/\s*10/i)
    if (near) avg10 = Number(near[1])
  }

  const dimensions: Record<string, number | null> = {}
  for (const field of COMMUNITY_STAT_FIELDS) {
    const label = COMMUNITY_CRITERION_LABELS[field]
    const match = text.match(new RegExp(`${label}\\s+(\\d+(?:\\.\\d+)?)`))
    dimensions[field] = match ? Number(match[1]) : null
  }
  return { count, avg10, dimensions }
}

function headerClaims(stats: ReturnType<typeof computeCommunityStatsFromRatings>) {
  return {
    count: stats.count,
    avg10: stats.avg10,
    dimensions: "dimensions" in stats ? stats.dimensions : null,
  }
}

describe("syncEditorialCommunityNumbers", () => {
  it("rewrites stale avg/count to live signed-in stats", () => {
    const synced = syncEditorialCommunityNumbers(sections, {
      avg10: 9.8,
      count: 4,
      dimensions: {
        emotionalRangeDepth: 9.8,
        characterBelievability: 9.8,
        technicalSkill: 9.8,
        screenPresence: 9.8,
        chemistryInteraction: 9.8,
      },
    })
    expect(synced.overview).toContain("sit near 9.8/10")
    expect(synced.overview).not.toContain("9.6/10")
    expect(synced.communityTake).toContain("Only 4 community ratings have landed so far")
    expect(synced.communityTake).toContain("headline community average is 9.8/10")
    expect(synced.communityTake).not.toContain("Only 2 community")
  })

  it("keeps the criteria breakdown and stronger-rated-turns line under 3 ratings", () => {
    const stale = buildTemplateEditorial(staleFacts())
    const live = computeCommunityStatsFromRatings([dims({ all: 92 })])
    const synced = syncEditorialCommunityNumbers(stale, live)
    expect(synced.overview).toMatch(/stronger rated turns/)
    expect(synced.overview).toContain("sit near 9.2/10")
    expect(synced.scoreAnalysis).toContain("Breakdown: Emotional Range & Depth 9.2")
    expect(synced.scoreAnalysis).toContain("Character Believability 9.2")
    expect(synced.scoreAnalysis).toContain("Technical Skill 9.2")
    expect(synced.scoreAnalysis).toContain("Screen Presence 9.2")
    expect(synced.scoreAnalysis).toContain("Chemistry & Interaction 9.2")
    expect(synced.communityTake).toContain("Only 1 community rating has landed so far")
  })
})

describe("rate page notes and header share live community stats", () => {
  const staleZero = buildTemplateEditorial(
    staleFacts({
      actorName: "Brad Pitt",
      movieTitle: "Fight Club",
      movieYear: 1999,
      character: "Tyler Durden",
      ratingCount: 0,
      avg10: null,
      dimensions: {
        emotionalRangeDepth: null,
        characterBelievability: null,
        technicalSkill: null,
        screenPresence: null,
        chemistryInteraction: null,
      },
      strongestDimensions: [],
      weakestDimensions: [],
    }),
  )

  it("matches header claims when there are 0 signed-in ratings", () => {
    const live = computeCommunityStatsFromRatings([])
    const notes = syncEditorialCommunityNumbers(staleZero, live)
    const header = headerClaims(live)
    const parsed = parseNotesClaims(notesBlob(notes))
    expect(header.count).toBe(0)
    expect(parsed.count).toBe(header.count)
    expect(parsed.avg10).toBeNull()
    expect(notes.communityTake).toMatch(/No signed community ratings are recorded yet/)
    expect(notes.scoreAnalysis).toContain("dimension averages are still forming")
  })

  it("matches header claims for 1 signed-in rating, including singular grammar", () => {
    const live = computeCommunityStatsFromRatings([
      dims({
        emotionalRangeDepth: 90,
        characterBelievability: 80,
        technicalSkill: 70,
        screenPresence: 100,
        chemistryInteraction: 60,
      }),
    ])
    const notes = syncEditorialCommunityNumbers(buildTemplateEditorial(staleFacts()), live)
    const header = headerClaims(live)
    const parsed = parseNotesClaims(notesBlob(notes))
    expect(header.count).toBe(1)
    expect(parsed.count).toBe(header.count)
    expect(parsed.avg10).toBe(header.avg10)
    expect(parsed.dimensions).toEqual(header.dimensions)
    expect(notes.overview).toMatch(/stronger rated turns|sit around|sit near/)
    expect(notes.scoreAnalysis).toMatch(/Breakdown: Emotional Range & Depth/)
  })

  it("matches header claims for 2 signed-in ratings", () => {
    const live = computeCommunityStatsFromRatings([
      dims({ all: 100 }),
      dims({ all: 80 }),
    ])
    const notes = syncEditorialCommunityNumbers(buildTemplateEditorial(staleFacts()), live)
    const header = headerClaims(live)
    const parsed = parseNotesClaims(notesBlob(notes))
    expect(header.count).toBe(2)
    expect(parsed.count).toBe(2)
    expect(parsed.avg10).toBe(header.avg10)
    expect(parsed.dimensions).toEqual(header.dimensions)
    expect(notes.overview).toContain("stronger rated turns")
    expect(notes.scoreAnalysis).toContain("Emotional Range & Depth 9.0")
  })

  it("matches header claims for 3+ signed-in ratings and rewrites a zero-rating snapshot", () => {
    const live = computeCommunityStatsFromRatings([
      dims({
        emotionalRangeDepth: 81,
        characterBelievability: 91,
        technicalSkill: 84,
        screenPresence: 91,
        chemistryInteraction: 91,
      }),
      dims({
        emotionalRangeDepth: 81,
        characterBelievability: 91,
        technicalSkill: 84,
        screenPresence: 91,
        chemistryInteraction: 91,
      }),
      dims({
        emotionalRangeDepth: 81,
        characterBelievability: 91,
        technicalSkill: 84,
        screenPresence: 91,
        chemistryInteraction: 91,
      }),
    ])
    const notes = syncEditorialCommunityNumbers(staleZero, live)
    const header = headerClaims(live)
    const parsed = parseNotesClaims(notesBlob(notes))
    expect(header.count).toBe(3)
    expect(parsed.count).toBe(header.count)
    expect(parsed.avg10).toBe(header.avg10)
    expect(parsed.dimensions).toEqual(header.dimensions)
    expect(notes.communityTake).not.toMatch(/No signed community ratings/)
    expect(notes.communityTake).toContain("Only 3 community ratings have landed so far")
  })

  it("ignores guest ratings so notes and header stay on the signed-in aggregate", () => {
    const signedIn = [
      dims({ all: 88 }),
      dims({ all: 88 }),
      dims({ all: 88 }),
      dims({ all: 88 }),
    ]
    const guestRows = [dims({ all: 100 }), dims({ all: 50 })]
    const live = computeCommunityStatsFromRatings(signedIn)
    const mixedIfGuestsCounted = computeCommunityStatsFromRatings([...signedIn, ...guestRows])
    expect(mixedIfGuestsCounted.count).toBe(6)
    expect(live.count).toBe(4)
    expect(live.avg10).toBe(8.8)

    const notes = syncEditorialCommunityNumbers(buildTemplateEditorial(staleFacts()), live)
    const header = headerClaims(live)
    const parsed = parseNotesClaims(notesBlob(notes))
    expect(parsed.count).toBe(header.count)
    expect(parsed.avg10).toBe(header.avg10)
    expect(parsed.dimensions).toEqual(header.dimensions)
    expect(parsed.count).not.toBe(mixedIfGuestsCounted.count)
    expect(notes.scoreAnalysis).toContain("Emotional Range & Depth 8.8")
    expect(notes.scoreAnalysis).not.toContain("Emotional Range & Depth 9.5")
  })

  it("rewrites a stale 1-rating / 9.5 snapshot to the live 4-rating / 8.8 header", () => {
    const live = computeCommunityStatsFromRatings([
      dims({ all: 88 }),
      dims({ all: 88 }),
      dims({ all: 88 }),
      dims({ all: 88 }),
    ])
    const notes = syncEditorialCommunityNumbers(buildTemplateEditorial(staleFacts()), live)
    const parsed = parseNotesClaims(notesBlob(notes))
    expect(parsed.count).toBe(4)
    expect(parsed.avg10).toBe(8.8)
    expect(parsed.dimensions.emotionalRangeDepth).toBe(8.8)
    expect(notes.communityTake).not.toContain("Only 1 community rating")
    expect(notes.scoreAnalysis).not.toContain("9.5")
  })
})
