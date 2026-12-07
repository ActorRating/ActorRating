/**
 * @jest-environment node
 */

import { prefersMarkdown } from "@/lib/markdown-for-agents/accept"

describe("prefersMarkdown", () => {
  it("is true for Accept: text/markdown", () => {
    expect(prefersMarkdown("text/markdown")).toBe(true)
  })

  it("is true when markdown outranks html", () => {
    expect(prefersMarkdown("text/markdown, text/html;q=0.9")).toBe(true)
  })

  it("is false for typical browser Accept", () => {
    expect(
      prefersMarkdown(
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      ),
    ).toBe(false)
  })

  it("is false when html outranks markdown", () => {
    expect(prefersMarkdown("text/html, text/markdown;q=0.8")).toBe(false)
  })

  it("is false for empty or missing Accept", () => {
    expect(prefersMarkdown(null)).toBe(false)
    expect(prefersMarkdown("")).toBe(false)
  })

  it("wins ties when text/markdown is explicit", () => {
    expect(prefersMarkdown("text/markdown, text/html")).toBe(true)
  })

  it("prefers markdown for mixed agent Accept with q-values", () => {
    expect(
      prefersMarkdown("text/markdown, text/html;q=0.9, */*;q=0.8"),
    ).toBe(true)
  })

  it("prefers markdown for check:llms Accept (tie at q=1)", () => {
    expect(prefersMarkdown("text/plain,text/markdown,text/html,*/*")).toBe(
      true,
    )
  })

  it("does not prefer markdown when html has a higher q", () => {
    expect(
      prefersMarkdown("text/html;q=1, text/markdown;q=0.5, */*;q=0.1"),
    ).toBe(false)
  })
})

