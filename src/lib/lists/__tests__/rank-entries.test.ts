import { assignListRanks } from "../rank-entries"

function row(movie: string, avg: number | null, count: number) {
  return { movie, communityAvg10: avg, communityRatingCount: count }
}

describe("assignListRanks", () => {
  it("ranks only roles with at least 3 signed-in ratings, by plain average", () => {
    const display = assignListRanks(
      [
        row("rescue-dawn-2007", 10, 2),
        row("american-psycho-2000", 10, 1),
        row("vice-2018", 8.2, 3),
        row("the-fighter-2010", 9.3, 5),
        row("the-bride-2026", null, 0),
      ],
      3,
    )

    expect(display.map((item) => [item.entry.movie, item.rank])).toEqual([
      ["the-fighter-2010", 1],
      ["vice-2018", 2],
      ["rescue-dawn-2007", null],
      ["american-psycho-2000", null],
      ["the-bride-2026", null],
    ])
  })

  it("orders a newly eligible higher average ahead of a lower one", () => {
    const display = assignListRanks(
      [
        row("the-fighter-2010", 9.3, 5),
        row("rescue-dawn-2007", 10, 3),
      ],
      3,
    )

    expect(display.map((item) => item.entry.movie)).toEqual([
      "rescue-dawn-2007",
      "the-fighter-2010",
    ])
  })

  it("keeps editorial numbers when the database loaded no ratings", () => {
    const display = assignListRanks(
      [row("the-fighter-2010", null, 0), row("rescue-dawn-2007", null, 0)],
      3,
    )

    expect(display.map((item) => item.rank)).toEqual([1, 2])
  })

  it("keeps editorial numbering when the list sets no threshold", () => {
    const display = assignListRanks(
      [row("rescue-dawn-2007", 10, 2), row("the-fighter-2010", 9.3, 5)],
      undefined,
    )

    expect(display.map((item) => [item.entry.movie, item.rank])).toEqual([
      ["rescue-dawn-2007", 1],
      ["the-fighter-2010", 2],
    ])
  })
})
