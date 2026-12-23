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
