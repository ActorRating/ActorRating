import type { EnrichedPerformance } from "@/lib/performances-by-lookup";
import { createActorSlug, createMovieSlug } from "@/lib/createSlug";
import { getRateUrl } from "@/lib/slugHelper";
import { MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE } from "@/lib/ratings/community-stats";

function still(
  actor: string,
  movie: string,
  year: number,
  role: string,
  image: string,
  focus: number,
  movieSlug = createMovieSlug(movie, year),
) {
  return { actor, movie, year, role, image, focus, movieSlug };
}

// Editorial selection and crop positions. Ratings and identifiers always come from the catalog.
export const homeSelection = [
  still(
    "Cillian Murphy",
    "Oppenheimer",
    2023,
    "J. Robert Oppenheimer",
    "atom",
    50,
  ),
  still(
    "Timothée Chalamet",
    "Dune: Part Two",
    2024,
    "Paul Atreides",
    "paul2",
    48,
  ),
  still("Emma Stone", "Poor Things", 2023, "Bella Baxter", "stone", 90),
  still("Joaquin Phoenix", "Joker", 2019, "Arthur Fleck", "phoenix", 79),
  still("Zendaya", "Dune: Part Two", 2024, "Chani", "paul", 34),
  still(
    "Leonardo DiCaprio",
    "The Wolf of Wall Street",
    2013,
    "Jordan Belfort",
    "leo",
    50,
  ),
  still("Ana de Armas", "Blade Runner 2049", 2017, "Joi", "joi", 48),
  still("Heath Ledger", "The Dark Knight", 2008, "The Joker", "ledger", 67),
  still(
    "Margot Robbie",
    "The Wolf of Wall Street",
    2013,
    "Naomi Lapaglia",
    "margot",
    33,
  ),
  still(
    "Michelle Yeoh",
    "Everything Everywhere All at Once",
    2022,
    "Evelyn Wang",
    "yeoh",
    48,
    "everything-everywhere-all-at-once",
  ),
  still("J.K. Simmons", "Whiplash", 2014, "Terence Fletcher", "fletcher", 30),
  still(
    "Florence Pugh",
    "Dune: Part Two",
    2024,
    "Princess Irulan",
    "princess",
    38,
  ),
  still(
    "Daniel Day-Lewis",
    "There Will Be Blood",
    2007,
    "Daniel Plainview",
    "plainview",
    55,
  ),
  still("Margot Robbie", "Barbie", 2023, "Barbie", "barbie", 65),
  still("Marlon Brando", "The Godfather", 1972, "Vito Corleone", "vito", 65),
];
export const homeSpotlights = [
  "atom",
  "barbie",
  "ledger",
  "paul",
  "vito",
] as const;
export const HOME_PRIMARY_RATE_HREF = "/discover";

export function homePerformances(rows: EnrichedPerformance[]) {
  return homeSelection.map((item) => {
    const row = rows.find(
      (p) =>
        p.actor.name === item.actor &&
        p.movie.title === item.movie &&
        p.movie.year === item.year,
    );
    const count = row?.ratingCount ?? 0;
    const average = row?.averageRating;
    return {
      ...item,
      ids: row ? { actorId: row.actorId, movieId: row.movieId } : null,
      href: row
        ? getRateUrl(row.actor, row.movie)
        : `/rate/${item.movieSlug}/${createActorSlug(item.actor)}`,
      score:
        count >= MIN_SIGNED_IN_RATINGS_FOR_PUBLIC_SCORE &&
        average != null &&
        average > 0
          ? (average / 10).toFixed(1)
          : null,
      count,
    };
  });
}
export type HomeRole = ReturnType<typeof homePerformances>[number];
