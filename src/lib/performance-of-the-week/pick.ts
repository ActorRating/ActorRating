/**
 * Pure helpers for Performance of the Week auto-pick.
 * Keep free of Prisma / Next so unit tests stay fast.
 */

/** Stable non-crypto hash → index in [0, length). */
export function stableIndexFromWeekKey(weekStartKey: string, length: number): number {
  if (length <= 0) return 0
  let h = 2166136261
  for (let i = 0; i < weekStartKey.length; i++) {
    h ^= weekStartKey.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % length
}

/** YYYY-MM-DD Monday keys only. */
export function isValidWeekStartKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split("-").map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d))
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d
  )
}

/**
 * Seconds from `now` until `weekEnd` (inclusive end), clamped to [60, maxTtl].
 */
export function cacheTtlSecondsUntil(
  weekEnd: Date,
  now: Date = new Date(),
  maxTtl: number,
): number {
  const remainingMs = weekEnd.getTime() - now.getTime()
  const remainingSec = Math.ceil(remainingMs / 1000)
  if (!Number.isFinite(remainingSec) || remainingSec < 60) return 60
  return Math.min(remainingSec, maxTtl)
}
