/**
 * SSRF-safe portrait fetch for share/OG cards.
 * Only allowlisted image hosts are requested; failures return null.
 */

import { upgradeActorImageRes } from "@/lib/tmdb"

const MAX_IMAGE_BYTES = 1_500_000

export function isAllowedShareImageUrl(raw: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    return false
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false
  const host = parsed.hostname.toLowerCase()
  return (
    host === "image.tmdb.org" ||
    host.endsWith(".tmdb.org") ||
    host === "actorrating.com" ||
    host.endsWith(".actorrating.com")
  )
}

export async function toEmbeddedImageDataUrl(
  url: string | null | undefined,
): Promise<string | null> {
  if (!url) return null
  try {
    const upgraded = upgradeActorImageRes(url) ?? url
    if (!isAllowedShareImageUrl(upgraded)) return null
    const res = await fetch(upgraded, {
      headers: { Accept: "image/*" },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return null
    const contentType = res.headers.get("content-type") || "image/jpeg"
    if (!contentType.startsWith("image/")) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) return null
    return `data:${contentType};base64,${buf.toString("base64")}`
  } catch {
    return null
  }
}
