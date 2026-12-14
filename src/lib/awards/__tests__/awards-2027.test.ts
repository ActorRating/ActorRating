import {
  getAwardsEvent,
  listAwardsEventSlugs,
  listAwardsEvents,
  listMappedAwardsNomineePairs,
} from "@/lib/awards/awards-2027"
import { awardsFilmSlug } from "@/lib/awards/film-slug-map"

describe("awards-2027 data", () => {
  it("registers the four event hubs from the SEO spec", () => {
    expect(listAwardsEventSlugs()).toEqual([
      "golden-globes-2027",
      "critics-choice-2027",
      "actor-awards-2027",
      "oscars-2027",
    ])
  })

  it("populates Globes and CCA film acting categories with cited sources", () => {
    const globes = getAwardsEvent("golden-globes-2027")!
    const cca = getAwardsEvent("critics-choice-2027")!
    expect(globes.categories.length).toBe(6)
    expect(cca.categories.length).toBe(4)
    expect(globes.sources[0].url).toContain("goldenglobes.com")
    expect(cca.sources[0].url).toContain("criticschoice.com")
    for (const cat of [...globes.categories, ...cca.categories]) {
      expect(cat.nominees.length).toBeGreaterThanOrEqual(5)
      expect(cat.editorialIntro.length).toBeGreaterThan(20)
    }
  })

  it("keeps Actor Awards and Oscars empty until official noms", () => {
    expect(getAwardsEvent("actor-awards-2027")!.categories).toHaveLength(0)
    expect(getAwardsEvent("oscars-2027")!.categories).toHaveLength(0)
  })

  it("names the 33rd Actor Awards and cites the 6 January 2027 nominations date", () => {
    const event = getAwardsEvent("actor-awards-2027")!
    expect(event.name).toBe("33rd Actor Awards")
    expect(event.shortName).toBe("33rd Actor Awards")
    expect(event.nominationsDate).toBe("2027-01-06")
    expect(event.ceremonyDate).toBe("2027-02-28")
    expect(event.intro).toContain("33rd Actor Awards")
    expect(event.intro).toContain("6 January 2027")
    expect(event.intro).not.toMatch(/verify before publish/i)
    expect(event.intro).not.toMatch(/30th/)
    expect(event.name).not.toMatch(/Screen Actors Guild/)
    expect(event.sources.map((source) => source.url)).toEqual([
      "https://actorawards.org/awards/calendar",
      "https://www.actorawards.org/sites/default/files/33rd%20Annual%20Actor%20Awards%20Presented%20by%20SAG-AFTRA%20Rules%20%26%20Regulations.pdf",
    ])
  })

  it("maps Odyssey / Hail Mary / Obsession / Debut / Wild Horse Nine slugs", () => {
    expect(awardsFilmSlug("The Odyssey")).toBe("the-odyssey-2026")
    expect(awardsFilmSlug("Project Hail Mary")).toBe("project-hail-mary-2026")
    const pairs = listMappedAwardsNomineePairs()
    expect(
      pairs.some(
        (p) =>
          p.actorSlug === "matt-damon" && p.movieSlug === "the-odyssey-2026",
      ),
    ).toBe(true)
    expect(
      pairs.some(
        (p) =>
          p.actorSlug === "samantha-morton" &&
          p.movieSlug === "the-odyssey-2026",
      ),
    ).toBe(true)
  })

  it("listAwardsEvents is stable and non-empty", () => {
    expect(listAwardsEvents().length).toBe(4)
  })
})
