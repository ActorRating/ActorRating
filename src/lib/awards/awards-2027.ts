/**
 * Curated 2027 awards-season hub data (film acting categories only).
 *
 * Sources must be official nominee lists. Do not invent nominees, odds, or
 * forecasts. Actor Awards (33rd; nominations 6 Jan 2027) and Oscars (noms 21 Jan)
 * stay empty until Content adds cited rows after those announcements.
 */

import { awardsActorSlug, awardsFilmSlug } from "@/lib/awards/film-slug-map"
import type { AwardsEvent, AwardsNominee } from "@/lib/awards/types"

function n(actorName: string, filmTitle: string): AwardsNominee {
  return {
    actorName,
    actorSlug: awardsActorSlug(actorName),
    filmTitle,
    movieSlug: awardsFilmSlug(filmTitle),
  }
}

const GLOBES_SOURCE = {
  label: "Golden Globes — 84th nominations announcement (7 Dec 2026)",
  url: "https://goldenglobes.com/articles/nominations-announced-for-84th-annual-golden-globes/",
}

const CCA_SOURCE = {
  label: "Critics Choice Association — 32nd nominations (4 Dec 2026)",
  url: "https://www.criticschoice.com/nominations-announced-for-the-32nd-annual-critics-choice-awards-hosted-by-janelle-james/",
}

export const AWARDS_EVENTS_2027: readonly AwardsEvent[] = [
  {
    slug: "golden-globes-2027",
    name: "84th Golden Globe Awards",
    shortName: "Golden Globes 2027",
    ceremonyDate: "2027-01-10",
    nominationsDate: "2026-12-07",
    sources: [GLOBES_SOURCE],
    intro:
      "Film acting nominees for the 84th Golden Globes, paired with ActorRating community scores when at least three signed-in ratings exist. Scores are never invented; guest ratings are never shown.",
    categories: [
      {
        id: "gg-actress-drama",
        name: "Best Performance by a Female Actor in a Motion Picture – Drama",
        editorialIntro:
          "Drama lead actress nominees. Click through to rate the performance when the film is in our catalog.",
        nominees: [
          n("Emily Blunt", "Disclosure Day"),
          n("Jeon Do-yeon", "Possible Love"),
          n("Virginie Efira", "All of a Sudden"),
          n("Sandra Hüller", "Rose"),
          n("Renate Reinsve", "Fjord"),
          n("Léa Seydoux", "Gentle Monster"),
        ],
      },
      {
        id: "gg-actor-drama",
        name: "Best Performance by a Male Actor in a Motion Picture – Drama",
        editorialIntro:
          "Drama lead actor nominees, including Matt Damon in The Odyssey — our densest rated 2026 cast hub.",
        nominees: [
          n("Matt Damon", "The Odyssey"),
          n("Pedro Pascal", "Behemoth!"),
          n("Robert Pattinson", "Primetime"),
          n("Andrew Scott", "Elsinore"),
          n("Sebastian Stan", "Fjord"),
          n("John Turturro", "The Only Living Pickpocket in New York"),
        ],
      },
      {
        id: "gg-actress-comedy",
        name: "Best Performance by a Female Actor in a Motion Picture – Musical or Comedy",
        editorialIntro:
          "Musical/comedy lead actress nominees. Several titles (The Invite, The Drama) may still be filling in the catalog.",
        nominees: [
          n("Olivia Colman", "Wicker"),
          n("Hannah Einbinder", "Teenage Sex and Death at Camp Miasma"),
          n("Julianne Moore", "The Debut"),
          n("Inde Navarrette", "Obsession"),
          n("Olivia Wilde", "The Invite"),
          n("Zendaya", "The Drama"),
        ],
      },
      {
        id: "gg-actor-comedy",
        name: "Best Performance by a Male Actor in a Motion Picture – Musical or Comedy",
        editorialIntro:
          "Musical/comedy lead actor nominees, including Ryan Gosling (Project Hail Mary) and Seth Rogen (The Invite).",
        nominees: [
          n("Yura Borisov", "Artificial"),
          n("Tom Cruise", "Digger"),
          n("Ryan Gosling", "Project Hail Mary"),
          n("Anthony Ippolito", "I Play Rocky"),
          n("John Malkovich", "Wild Horse Nine"),
          n("Seth Rogen", "The Invite"),
        ],
      },
      {
        id: "gg-supporting-actress",
        name: "Best Performance by a Female Actor in a Supporting Role in Any Motion Picture",
        editorialIntro:
          "Supporting actress nominees across drama and comedy — including two Odyssey cast members.",
        nominees: [
          n("Penélope Cruz", "The Invite"),
          n("Anne Hathaway", "The Odyssey"),
          n("Sandra Hüller", "Fatherland"),
          n("Samantha Morton", "The Odyssey"),
          n("Kate O'Flynn", "Tender Loving Care"),
          n("Tao Okamoto", "All of a Sudden"),
        ],
      },
      {
        id: "gg-supporting-actor",
        name: "Best Performance by a Male Actor in a Supporting Role in Any Motion Picture",
        editorialIntro:
          "Supporting actor nominees. John Leguizamo’s Odyssey page is live on ActorRating when you want to rate the craft criteria.",
        nominees: [
          n("Andrew Garfield", "Artificial"),
          n("Paul Giamatti", "The Debut"),
          n("Guitarricadelafuente", "La Bola Negra"),
          n("John Leguizamo", "The Odyssey"),
          n("Edward Norton", "The Invite"),
          n("Sam Rockwell", "Wild Horse Nine"),
        ],
      },
    ],
  },
  {
    slug: "critics-choice-2027",
    name: "32nd Critics Choice Awards",
    shortName: "Critics Choice 2027",
    ceremonyDate: "2027-01-03",
    nominationsDate: "2026-12-04",
    sources: [CCA_SOURCE],
    intro:
      "Film acting nominees for the 32nd Critics Choice Awards. Community averages appear only with ≥3 signed-in ratings — the same gate used site-wide.",
    categories: [
      {
        id: "cca-actor",
        name: "Best Actor",
        editorialIntro:
          "Lead actor nominees. The Odyssey and Project Hail Mary already have rate pages for several of these performances.",
        nominees: [
          n("Matt Damon", "The Odyssey"),
          n("Ryan Gosling", "Project Hail Mary"),
          n("Anthony Ippolito", "I Play Rocky"),
          n("John Malkovich", "Wild Horse Nine"),
          n("Andrew Scott", "Elsinore"),
          n("John Turturro", "The Only Living Pickpocket in New York"),
        ],
      },
      {
        id: "cca-actress",
        name: "Best Actress",
        editorialIntro:
          "Lead actress nominees spanning Disclosure Day, The Debut, Obsession, and The Invite.",
        nominees: [
          n("Emily Blunt", "Disclosure Day"),
          n("Sandra Hüller", "Rose"),
          n("Jeon Do-yeon", "Possible Love"),
          n("Julianne Moore", "The Debut"),
          n("Inde Navarrette", "Obsession"),
          n("Olivia Wilde", "The Invite"),
        ],
      },
      {
        id: "cca-supporting-actor",
        name: "Best Supporting Actor",
        editorialIntro:
          "Supporting actor nominees — note two Odyssey nods (Leguizamo, Pattinson) on the same cast hub.",
        nominees: [
          n("Andrew Garfield", "Artificial"),
          n("Paul Giamatti", "The Debut"),
          n("Guitarricadelafuente", "La Bola Negra"),
          n("John Leguizamo", "The Odyssey"),
          n("Robert Pattinson", "The Odyssey"),
          n("Sam Rockwell", "Wild Horse Nine"),
        ],
      },
      {
        id: "cca-supporting-actress",
        name: "Best Supporting Actress",
        editorialIntro:
          "Supporting actress nominees including Anne Hathaway and Samantha Morton for The Odyssey.",
        nominees: [
          n("Penélope Cruz", "The Invite"),
          n("Anne Hathaway", "The Odyssey"),
          n("Samantha Morton", "The Odyssey"),
          n("Tao Okamoto", "All of a Sudden"),
          n("Sophie Okonedo", "Mouse"),
          n("Amanda Seyfried", "You Can See Everything"),
        ],
      },
    ],
  },
  {
    slug: "actor-awards-2027",
    name: "33rd Actor Awards",
    shortName: "33rd Actor Awards",
    ceremonyDate: "2027-02-28",
    nominationsDate: "2027-01-06",
    sources: [
      {
        label: "Actor Awards official calendar — nominations announced 6 January 2027",
        url: "https://actorawards.org/awards/calendar",
      },
      {
        label:
          "33rd Annual Actor Awards Presented by SAG-AFTRA — rules and regulations",
        url: "https://www.actorawards.org/sites/default/files/33rd%20Annual%20Actor%20Awards%20Presented%20by%20SAG-AFTRA%20Rules%20%26%20Regulations.pdf",
      },
    ],
    intro:
      "Nominations for the 33rd Actor Awards will be announced on 6 January 2027. This hub will list film acting nominees with citations once the official list is out — no placeholders.",
    categories: [],
  },
  {
    slug: "oscars-2027",
    name: "99th Academy Awards",
    shortName: "Oscars 2027",
    ceremonyDate: "2027-03-14",
    nominationsDate: "2027-01-21",
    sources: [
      {
        label: "Oscars.org (nominations pending)",
        url: "https://www.oscars.org/",
      },
    ],
    intro:
      "Oscar nominations for acting are expected 21 January 2027. Categories will be filled from the Academy’s official list only — we will not pre-populate predictions.",
    categories: [],
  },
]

export function listAwardsEvents(): readonly AwardsEvent[] {
  return AWARDS_EVENTS_2027
}

export function getAwardsEvent(slug: string): AwardsEvent | null {
  return AWARDS_EVENTS_2027.find((e) => e.slug === slug) ?? null
}

export function listAwardsEventSlugs(): string[] {
  return AWARDS_EVENTS_2027.map((e) => e.slug)
}

/** Flat nominee pairs that have both actor + movie slugs (for allowlists / linking). */
export function listMappedAwardsNomineePairs(): Array<{
  actorSlug: string
  movieSlug: string
  actorName: string
  filmTitle: string
  eventSlug: string
  categoryId: string
}> {
  const out: Array<{
    actorSlug: string
    movieSlug: string
    actorName: string
    filmTitle: string
    eventSlug: string
    categoryId: string
  }> = []
  for (const event of AWARDS_EVENTS_2027) {
    for (const cat of event.categories) {
      for (const nom of cat.nominees) {
        if (!nom.actorSlug || !nom.movieSlug) continue
        out.push({
          actorSlug: nom.actorSlug,
          movieSlug: nom.movieSlug,
          actorName: nom.actorName,
          filmTitle: nom.filmTitle,
          eventSlug: event.slug,
          categoryId: cat.id,
        })
      }
    }
  }
  return out
}
