import {
  homePerformances,
  homeSelection,
  homeSpotlights,
} from "@/lib/home-featured-performance";
import type { EnrichedPerformance } from "@/lib/performances-by-lookup";

const target = homeSelection[0];
const row: EnrichedPerformance = {
  id: "perf",
  actorId: "actor",
  movieId: "movie",
  character: target.role,
  actor: { id: "actor", name: target.actor, slug: "canonical-actor" },
  movie: {
    id: "movie",
    title: target.movie,
    year: target.year,
    slug: "canonical-film",
  },
  averageRating: 89,
  ratingCount: 3,
};

describe("homepage performances", () => {
  it("features five different films and resolves each fallback rating URL", () => {
    const roles = homePerformances([]);
    const picks = homeSpotlights.map(
      (image) => roles.find((p) => p.image === image)!,
    );
    expect(new Set(picks.map((p) => p.movie)).size).toBe(5);
    expect(picks.map((p) => p.href)).toEqual([
      "/rate/oppenheimer-2023/cillian-murphy",
      "/rate/barbie-2023/margot-robbie",
      "/rate/the-dark-knight-2008/heath-ledger",
      "/rate/dune-part-two-2024/zendaya",
      "/rate/the-godfather-1972/marlon-brando",
    ]);
  });
  it("keeps canonical rating links, uses the 10-point scale and only attaches exact matches", () => {
    expect(homePerformances([row])[0]).toMatchObject({
      href: "/rate/canonical-film/canonical-actor",
      score: "8.9",
      ids: { actorId: "actor", movieId: "movie" },
    });
    expect(
      homePerformances([{ ...row, movie: { ...row.movie, year: 1999 } }])[0]
        .ids,
    ).toBeNull();
  });
  it("hides thin scores while keeping the role rateable", () => {
    expect(homePerformances([{ ...row, ratingCount: 2 }])[0]).toMatchObject({
      score: null,
      href: "/rate/canonical-film/canonical-actor",
    });
  });
  it("keeps a browsable fallback when the catalog can't load", () => {
    const roles = homePerformances([]);
    expect(roles[0]).toMatchObject({
      href: "/rate/oppenheimer-2023/cillian-murphy",
      score: null,
      ids: null,
    });
    expect(roles.find((p) => p.actor === "Timothée Chalamet")?.href).toBe(
      "/rate/dune-part-two-2024/timothee-chalamet",
    );
    expect(roles.find((p) => p.image === "yeoh")?.href).toBe(
      "/rate/everything-everywhere-all-at-once/michelle-yeoh",
    );
    expect(new Set(roles.map((r) => r.image)).size).toEqual(roles.length);
  });
});
