/**
 * @jest-environment jsdom
 */

import React from "react"
import { render, screen } from "@testing-library/react"
import RatePageCrawlShell from "@/components/seo/RatePageCrawlShell"

const baseProps = {
  actorName: "Daniel Day-Lewis",
  actorHref: "/actors/daniel-day-lewis",
  movieTitle: "There Will Be Blood",
  movieHref: "/movies/there-will-be-blood-2007",
  movieYear: 2007,
  character: "Daniel Plainview",
  director: "Paul Thomas Anderson",
}

describe("RatePageCrawlShell community summary", () => {
  it("renders signed-in mean, count, criteria, and last updated when n >= 3", () => {
    render(
      <RatePageCrawlShell
        {...baseProps}
        communityStats={{
          avg10: 9.6,
          count: 6,
          lastUpdated: "2026-09-02T10:00:00.000Z",
          dimensions: {
            emotionalRangeDepth: 9.8,
            characterBelievability: 9.7,
            technicalSkill: 9.5,
            screenPresence: 9.6,
            chemistryInteraction: 9.4,
          },
        }}
      />,
    )

    const summary = screen.getByLabelText("Community rating summary")
    // Contiguous strings so `curl | grep 9.6/10` / `6 ratings` work on raw HTML.
    expect(summary.innerHTML).toContain("Community score 9.6/10 · 6 ratings")
    expect(summary.innerHTML).toContain("9.8/10")
    expect(summary.textContent).toMatch(/Emotional Range & Depth/)
    expect(summary.textContent).toMatch(/Character Believability/)
    expect(summary.textContent).toMatch(/Technical Skill/)
    expect(summary.textContent).toMatch(/Screen Presence/)
    expect(summary.textContent).toMatch(/Chemistry & Interaction/)
    expect(summary.innerHTML).toContain("Last updated: 2026-09-02")
    expect(screen.queryByText(/not enough ratings yet/i)).toBeNull()
  })

  it("shows signed-in count without a community score when count < 3", () => {
    render(
      <RatePageCrawlShell
        {...baseProps}
        communityStats={{
          avg10: 8.0,
          count: 2,
          lastUpdated: "2026-01-01T00:00:00.000Z",
          dimensions: {
            emotionalRangeDepth: 8.0,
            characterBelievability: 8.0,
            technicalSkill: 8.0,
            screenPresence: 8.0,
            chemistryInteraction: 8.0,
          },
        }}
      />,
    )

    const summary = screen.getByLabelText("Community rating summary")
    expect(summary.textContent).toMatch(/2 signed-in ratings so far/)
    expect(summary.textContent).toMatch(/unlocks at 3/)
    expect(summary.textContent).not.toMatch(/Community score \d/)
    expect(summary.textContent).not.toMatch(/8\.0\/10/)
    expect(screen.queryByText(/not enough ratings yet/i)).toBeNull()
  })

  it("shows not enough ratings yet for zero signed-in ratings", () => {
    render(
      <RatePageCrawlShell
        {...baseProps}
        communityStats={{ avg10: null, count: 0, lastUpdated: null }}
      />,
    )

    const summary = screen.getByLabelText("Community rating summary")
    expect(summary.textContent).toMatch(/not enough ratings yet/i)
    expect(summary.textContent).not.toMatch(/Community score \d/)
  })
})
