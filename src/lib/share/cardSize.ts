export type ShareCardSize = "og" | "portrait" | "story" | "square" | "feed"

export function parseShareCardSize(raw: string | null | undefined): ShareCardSize {
  const value = (raw || "og").toLowerCase()
  if (value === "portrait" || value === "feed") return "portrait"
  if (value === "story") return "story"
  if (value === "square") return "square"
  return "og"
}

export function shareCardDimensions(size: ShareCardSize): { width: number; height: number } {
  if (size === "story") return { width: 1080, height: 1920 }
  if (size === "portrait" || size === "feed") return { width: 1080, height: 1350 }
  if (size === "square") return { width: 1080, height: 1080 }
  return { width: 1200, height: 630 }
}
