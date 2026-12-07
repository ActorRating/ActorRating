/**
 * Accept negotiation for agent Markdown responses.
 * Prefers text/markdown when its q-value beats text/html (explicit markdown wins ties).
 */

type MediaRange = {
  type: string
  subtype: string
  q: number
}

function parseAccept(header: string): MediaRange[] {
  const out: MediaRange[] = []
  for (const part of header.split(",")) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const [media, ...params] = trimmed.split(";")
    const [rawType, rawSubtype] = media.trim().toLowerCase().split("/")
    if (!rawType || !rawSubtype) continue
    let q = 1
    for (const param of params) {
      const [k, v] = param.trim().split("=")
      if (k === "q" && v != null) {
        const parsed = Number(v)
        q = Number.isFinite(parsed) ? parsed : 0
      }
    }
    if (q <= 0) continue
    out.push({ type: rawType, subtype: rawSubtype, q })
  }
  return out
}

function bestQuality(
  ranges: MediaRange[],
  type: string,
  subtype: string,
): number {
  let best = -1
  for (const range of ranges) {
    const typeOk = range.type === type || range.type === "*"
    const subtypeOk = range.subtype === subtype || range.subtype === "*"
    if (typeOk && subtypeOk) best = Math.max(best, range.q)
  }
  return best
}

/** True when the Accept header prefers text/markdown over text/html. */
export function prefersMarkdown(
  acceptHeader: string | null | undefined,
): boolean {
  if (!acceptHeader?.trim()) return false
  const ranges = parseAccept(acceptHeader)
  if (ranges.length === 0) return false

  const markdownQ = bestQuality(ranges, "text", "markdown")
  if (markdownQ < 0) return false

  const htmlQ = bestQuality(ranges, "text", "html")
  if (htmlQ < 0) return true
  if (markdownQ !== htmlQ) return markdownQ > htmlQ

  // Tie: only win when text/markdown is listed explicitly (not via */* alone).
  return ranges.some(
    (r) =>
      r.type === "text" && r.subtype === "markdown" && r.q === markdownQ,
  )
}
