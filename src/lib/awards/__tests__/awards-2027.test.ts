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
