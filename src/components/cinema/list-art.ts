type ListInfo = { title: string; art: string | null; group: string };
const editions: Record<string, ListInfo> = {
  "al-pacino-performances-ranked": {
    art: "/cinema/pacino.webp",
    title: "Al Pacino, ranked",
    group: "Actors",
  },
  "brad-pitt-performances-ranked": {
    art: "/cinema/pitt.webp",
    title: "Brad Pitt, ranked",
    group: "Actors",
  },
  "christian-bale-transformations-rated": {
    art: "/cinema/fighter.webp",
    title: "The transformations of Christian Bale",
    group: "Actors",
  },
  "daniel-day-lewis-performances-ranked": {
    art: "/cinema/plainview.webp",
    title: "Daniel Day-Lewis, ranked",
    group: "Actors",
  },
  "hugh-jackman-performances-ranked": {
    art: "/cinema/prestige.webp",
    title: "Hugh Jackman, ranked",
    group: "Actors",
  },
  "johnny-depp-performances-ranked": {
    art: "/cinema/pirates.webp",
    title: "Johnny Depp, ranked",
    group: "Actors",
  },
  "matt-damon-performances-ranked": {
    art: "/cinema/ripley.webp",
    title: "Matt Damon, ranked",
    group: "Actors",
  },
  "meryl-streep-performances-ranked": {
    art: "/cinema/sophie.webp",
    title: "Meryl Streep, ranked",
    group: "Actors",
  },
  "robert-de-niro-performances-ranked": {
    art: "/cinema/travis.webp",
    title: "Robert De Niro, ranked",
    group: "Actors",
  },
  "robert-downey-jr-performances-ranked": {
    art: "/cinema/trinity.webp",
    title: "Robert Downey Jr., ranked",
    group: "Actors",
  },
  "ryan-gosling-performances-ranked": {
    art: "/cinema/notebook.webp",
    title: "Ryan Gosling, ranked",
    group: "Actors",
  },
  "5-performances-that-saved-mediocre-movies": {
    art: "/cinema/mummy.webp",
    title: "5 actors who saved the movie",
    group: "Themes",
  },
  "best-supporting-2020s-awards-contenders": {
    art: "/cinema/flash.webp",
    title: "Supporting stars of the 2020s",
    group: "Themes",
  },
  "most-unsettling-performances": {
    art: "/cinema/chigurh.webp",
    title: "Performances that unsettle",
    group: "Themes",
  },
  "pacino-de-niro-crime-cinema-rivalry": {
    art: "/cinema/corleone.webp",
    title: "Pacino vs. De Niro",
    group: "Rivalries",
  },
  "scene-stealers-supporting-performances": {
    art: "/cinema/mia.webp",
    title: "Scene stealers",
    group: "Themes",
  },
  "tarantino-ensembles-ranked": {
    art: "/cinema/pulp.webp",
    title: "Tarantino’s ensembles",
    group: "Themes",
  },
  "underrated-performances-christopher-nolan-films": {
    art: "/cinema/ledger.webp",
    title: "Nolan’s unsung performances",
    group: "Themes",
  },
  "how-to-rate-an-acting-performance": {
    art: "/cinema/fletcher.webp",
    title: "How to rate a performance",
    group: "Guides",
  },
  "best-villain-performances-rated": {
    art: "/cinema/ledger2-wide.webp",
    title: "Unforgettable villains",
    group: "Themes",
  },
  "joaquin-phoenix-performances-ranked": {
    art: "/cinema/master.webp",
    title: "Joaquin Phoenix, ranked",
    group: "Actors",
  },
  "leonardo-dicaprio-performances-ranked": {
    art: "/cinema/leo.webp",
    title: "Leonardo DiCaprio, ranked",
    group: "Actors",
  },
  "cillian-murphy-performances-ranked": {
    art: "/cinema/atom.webp",
    title: "Cillian Murphy, ranked",
    group: "Actors",
  },
  "oscar-winning-performances-rated": {
    art: "/cinema/hat-wide.webp",
    title: "Oscar-winning turns",
    group: "Themes",
  },
  "ledger-vs-phoenix-joker-compared": {
    art: "/cinema/phoenix-wide.webp",
    title: "Ledger vs. Phoenix",
    group: "Rivalries",
  },
  "the-odyssey-supporting-cast-rated": {
    art: "/hero/odyssey-damon-forest.webp",
    title: "The cast of The Odyssey",
    group: "Themes",
  },
};
export function listInfo(list: { slug: string; title: string }): ListInfo {
  return Object.hasOwn(editions, list.slug)
    ? editions[list.slug]
    : { title: list.title, art: null, group: "Themes" };
}
export function listArt(slug: string) {
  return Object.hasOwn(editions, slug) ? editions[slug].art : null;
}
