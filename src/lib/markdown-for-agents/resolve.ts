/**
 * Resolve a pathname to Markdown body + status for agent Accept negotiation.
 */

import type { PrismaClient } from "@prisma/client"
import {
  bestPerformancesSlug,
  isMarkdownNegotiatedPath,
  normalizePathname,
} from "@/lib/markdown-for-agents/paths"
import { markdownNotFoundBody } from "@/lib/markdown-for-agents/not-found"
import { renderBestPerformancesMarkdown } from "@/lib/markdown-for-agents/render-hub"
import {
  renderAboutMarkdown,
  renderHomeMarkdown,
  renderListMarkdown,
  renderListsIndexMarkdown,
  renderMethodologyMarkdown,
} from "@/lib/markdown-for-agents/render-static"

export type MarkdownResolveResult = {
  status: number
  body: string
}

export async function resolveMarkdownForPath(
  pathname: string,
  prisma?: PrismaClient,
): Promise<MarkdownResolveResult> {
  const path = normalizePathname(pathname)

  if (!isMarkdownNegotiatedPath(path)) {
    return { status: 404, body: markdownNotFoundBody(path) }
  }

  if (path === "/") {
    return { status: 200, body: renderHomeMarkdown() }
  }
  if (path === "/lists") {
    return { status: 200, body: renderListsIndexMarkdown() }
  }
  if (path.startsWith("/lists/")) {
    const slug = path.slice("/lists/".length)
    if (!slug || slug.includes("/")) {
      return { status: 404, body: markdownNotFoundBody(path) }
    }
    const body = renderListMarkdown(slug)
    if (!body) return { status: 404, body: markdownNotFoundBody(path) }
    return { status: 200, body }
  }
  if (path === "/methodology") {
    return { status: 200, body: renderMethodologyMarkdown() }
  }
  if (path === "/about") {
    return { status: 200, body: renderAboutMarkdown() }
  }

  const hubSlug = bestPerformancesSlug(path)
  if (hubSlug) {
    if (!prisma) {
      return { status: 404, body: markdownNotFoundBody(path) }
    }
    try {
      const body = await renderBestPerformancesMarkdown(prisma, hubSlug)
      if (!body) return { status: 404, body: markdownNotFoundBody(path) }
      return { status: 200, body }
    } catch (err) {
      console.error(`[agent-markdown] hub render failed for ${hubSlug}:`, err)
      return { status: 404, body: markdownNotFoundBody(path) }
    }
  }

  return { status: 404, body: markdownNotFoundBody(path) }
}
