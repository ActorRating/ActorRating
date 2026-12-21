/**
 * Pick a TMDB size tier that covers a 2× display of `cssPx` without pulling
 * `original` / h632 for a thumbnail. Non-TMDB URLs are returned unchanged.
 */
const TMDB_SIZE_RE = /\/t\/p\/[^/]+\//

export function tmdbImageForCssPx(
  url: string | null | undefined,
  cssPx: number,
): string | null {
  if (!url) return null
  if (!url.includes("image.tmdb.org/t/p/")) return url
  const need = Math.max(1, cssPx) * 2
  const size =
    need <= 92
      ? "w92"
      : need <= 185
        ? "w185"
        : need <= 342
          ? "w342"
          : need <= 500
            ? "w500"
            : need <= 780
              ? "w780"
              : "w1280"
  return url.replace(TMDB_SIZE_RE, `/t/p/${size}/`)
}
