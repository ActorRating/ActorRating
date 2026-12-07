/**
 * @jest-environment node
 */

import { shouldRewriteToAgentMarkdown } from "@/lib/markdown-for-agents/negotiate"

/** Same shape used by scripts/check-llms-txt.ts and many agents. */
const MIXED_MARKDOWN_PREFERRED =
  "text/markdown, text/html;q=0.9, */*;q=0.8"

const CHECK_LLMS_ACCEPT = "text/plain,text/markdown,text/html,*/*"

describe("shouldRewriteToAgentMarkdown", () => {
  it("rewrites corpus routes when Accept prefers markdown", () => {
    expect(shouldRewriteToAgentMarkdown("/lists", "text/markdown")).toBe(true)
    expect(
      shouldRewriteToAgentMarkdown("/lists", MIXED_MARKDOWN_PREFERRED),
    ).toBe(true)
    expect(shouldRewriteToAgentMarkdown("/", CHECK_LLMS_ACCEPT)).toBe(true)
    expect(
      shouldRewriteToAgentMarkdown("/methodology", MIXED_MARKDOWN_PREFERRED),
    ).toBe(true)
    expect(
      shouldRewriteToAgentMarkdown("/about", MIXED_MARKDOWN_PREFERRED),
    ).toBe(true)
    expect(
      shouldRewriteToAgentMarkdown(
        "/movies/the-odyssey-2026/best-performances",
        "text/markdown",
      ),
    ).toBe(true)
    expect(
      shouldRewriteToAgentMarkdown(
        "/lists/how-to-rate-an-acting-performance",
        MIXED_MARKDOWN_PREFERRED,
      ),
    ).toBe(true)
  })

  it("does not rewrite known HTML routes even when markdown is preferred", () => {
    for (const path of ["/news", "/stories", "/discover", "/contact", "/search"]) {
      expect(shouldRewriteToAgentMarkdown(path, MIXED_MARKDOWN_PREFERRED)).toBe(
        false,
      )
      expect(shouldRewriteToAgentMarkdown(path, CHECK_LLMS_ACCEPT)).toBe(false)
      expect(shouldRewriteToAgentMarkdown(path, "text/markdown")).toBe(false)
    }
    expect(
      shouldRewriteToAgentMarkdown(
        "/movies/the-odyssey-2026",
        MIXED_MARKDOWN_PREFERRED,
      ),
    ).toBe(false)
    expect(
      shouldRewriteToAgentMarkdown(
        "/rate/the-odyssey-2026/matt-damon",
        "text/markdown",
      ),
    ).toBe(false)
  })

  it("rewrites unknown paths that would 404 for a markdown 404 body", () => {
    expect(
      shouldRewriteToAgentMarkdown("/does-not-exist", "text/markdown"),
    ).toBe(true)
    expect(
      shouldRewriteToAgentMarkdown("/does-not-exist", MIXED_MARKDOWN_PREFERRED),
    ).toBe(true)
  })

  it("never rewrites when HTML is preferred or markdown is absent", () => {
    expect(
      shouldRewriteToAgentMarkdown(
        "/lists",
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      ),
    ).toBe(false)
    expect(
      shouldRewriteToAgentMarkdown("/lists", "text/html, text/markdown;q=0.8"),
    ).toBe(false)
    expect(shouldRewriteToAgentMarkdown("/does-not-exist", null)).toBe(false)
    expect(shouldRewriteToAgentMarkdown("/news", null)).toBe(false)
  })

  it("skips static assets", () => {
    expect(shouldRewriteToAgentMarkdown("/llms.txt", "text/markdown")).toBe(
      false,
    )
  })
})
