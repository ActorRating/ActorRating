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
})
