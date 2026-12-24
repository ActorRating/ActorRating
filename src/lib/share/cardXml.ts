/** Shared XML helpers for SVG share cards. */

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

export function truncate(str: string, max: number): string {
  const t = str.trim()
  if (t.length <= max) return t
  return `${t.slice(0, Math.max(1, max - 1)).trimEnd()}…`
}

/** Conservative width estimate for bold serif share-card names. */
export function estimateSerifBoldWidth(text: string, fontSize: number): number {
  return text.trim().length * fontSize * 0.58
}

export function wrapWords(text: string, maxWidth: number, fontSize: number, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (!current || estimateSerifBoldWidth(next, fontSize) <= maxWidth) {
      current = next
      continue
    }
    lines.push(current)
    current = word
  }
  if (current) lines.push(current)
  if (lines.length <= maxLines) return lines
  return [...lines.slice(0, maxLines - 1), lines.slice(maxLines - 1).join(" ")]
}

export function fitWrappedLabel(
  text: string,
  opts: { maxWidth: number; baseSize: number; minSize: number; maxLines?: number },
): { lines: string[]; fontSize: number } {
  const maxLines = opts.maxLines ?? 2
  const value = text.trim()
  if (!value) return { lines: [], fontSize: opts.baseSize }
  for (let size = opts.baseSize; size >= opts.minSize; size -= 1) {
    const lines = wrapWords(value, opts.maxWidth, size, maxLines)
    if (lines.length <= maxLines && lines.every((line) => estimateSerifBoldWidth(line, size) <= opts.maxWidth)) {
      return { lines, fontSize: size }
    }
  }
  return { lines: wrapWords(value, opts.maxWidth, opts.minSize, maxLines), fontSize: opts.minSize }
}

export function initialsFromName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "AR"
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase()
}

export function slugifyFilenamePart(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "card"
}

export const CARD_GOLD = "#FFD700"
export const CARD_GOLD_LIGHT = "#FFE55C"
export const CARD_AMBER = "#FFA500"
export const CARD_OBSIDIAN = "#070707"
export const CARD_FONT_SANS = "Liberation Sans, DejaVu Sans, sans-serif"
export const CARD_FONT_SERIF = "Liberation Serif, DejaVu Serif, serif"
