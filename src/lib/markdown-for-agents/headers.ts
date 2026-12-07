export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8"
export const ACCEPT_VARY = "Accept"

export function markdownResponseHeaders(): HeadersInit {
  return {
    "Content-Type": MARKDOWN_CONTENT_TYPE,
    Vary: ACCEPT_VARY,
    "Cache-Control": "public, max-age=0, must-revalidate",
  }
}
