/**
 * Middleware decision: when to rewrite to /api/agent-markdown.
 *
 * Covered corpus routes negotiate Markdown vs HTML.
 * Other known app routes always fall through to HTML.
 * Unknown paths (would 404 as HTML) may still get a Markdown 404.
 */

import { prefersMarkdown } from "@/lib/markdown-for-agents/accept"
import {
  isKnownAppPath,
  isMarkdownNegotiatedPath,
  isProbablyStaticAsset,
  normalizePathname,
} from "@/lib/markdown-for-agents/paths"

/**
 * True when this request should be rewritten to the agent Markdown handler.
 */
export function shouldRewriteToAgentMarkdown(
  pathname: string,
  acceptHeader: string | null | undefined,
): boolean {
  if (!prefersMarkdown(acceptHeader)) return false

  const path = normalizePathname(pathname)
  if (isProbablyStaticAsset(path)) return false

  // Corpus pages: serve Markdown (or a Markdown 404 for missing list/hub).
  if (isMarkdownNegotiatedPath(path)) return true

  // Existing HTML surfaces (/news, /discover, /stories, …) must stay HTML
  // even when Accept prefers text/markdown (e.g. check:llms mixed Accept).
  if (isKnownAppPath(path)) return false

  // Path would 404 as HTML (e.g. /does-not-exist) → Markdown 404 body.
  return true
}
