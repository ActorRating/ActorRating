import { createMovieSlug } from "@/lib/createSlug"
import {
  AWARDS_FILM_TMDB_ENTRIES,
  AWARDS_FILM_TMDB_IDS,
  isAwardsFilmTmdbId,
} from "@/lib/catalog/awards-film-tmdb-ids"

describe("awards-film-tmdb-ids", () => {
  it("lists the four live 404 awards films with unique TMDB ids", () => {
    expect(AWARDS_FILM_TMDB_ENTRIES).toHaveLength(4)
    expect(new Set(AWARDS_FILM_TMDB_IDS).size).toBe(4)
    expect(AWARDS_FILM_TMDB_IDS).toEqual(
      expect.arrayContaining([950028, 1248832, 1275779, 1325734]),
    )
  })

  it("expectedSlug matches createMovieSlug(title, year)", () => {
    for (const entry of AWARDS_FILM_TMDB_ENTRIES) {
      expect(createMovieSlug(entry.title, entry.year)).toBe(entry.expectedSlug)
    }
  })

  it("isAwardsFilmTmdbId recognizes curated ids only", () => {
    expect(isAwardsFilmTmdbId(950028)).toBe(true)
    expect(isAwardsFilmTmdbId(1)).toBe(false)
  })
})
