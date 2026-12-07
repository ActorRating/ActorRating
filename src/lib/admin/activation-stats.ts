import {
  DIRECT_UNKNOWN_SOURCE,
  PRE_TRACKING_SOURCE,
  resolveActivationSource,
} from "@/lib/tracking/signup-attribution"

export const ACTIVATION_WINDOW_HOURS = 48
export const DEFAULT_SIGNUP_LOOKBACK_DAYS = 30

export type ActivationSourceRow = {
  source: string
  signups: number
  activated: number
  activationRate: number
}

export type ActivationStats = {
  lookbackDays: number
  activationWindowHours: number
  since: string
  until: string
  totalSignups: number
  totalActivated: number
  overallActivationRate: number
  bySource: ActivationSourceRow[]
}

function pct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0
  return Math.round((numerator / denominator) * 1000) / 10
}

export function parseActivationLookbackDays(
  raw: string | null | undefined,
  fallback = DEFAULT_SIGNUP_LOOKBACK_DAYS,
): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return fallback
  const allowed = new Set([7, 14, 30, 60, 90])
  if (allowed.has(n)) return n
  if (n > 0 && n <= 180) return Math.floor(n)
  return fallback
}

/**
 * Pure aggregation helper — used by tests and by the DB-backed loader.
 * `activated` = first signed-in rating within `activationWindowHours` of signup.
 */
export function aggregateActivationStats(input: {
  users: Array<{
    createdAt: Date
    signupAttributionCapturedAt: Date | null
    signupUtmSource: string | null
    signupReferralCode: string | null
    signupReferrerDomain: string | null
    firstRatingAt: Date | null
  }>
  lookbackDays: number
  since: Date
  until: Date
  activationWindowHours?: number
}): ActivationStats {
  const windowMs =
    (input.activationWindowHours ?? ACTIVATION_WINDOW_HOURS) * 60 * 60 * 1000
  const buckets = new Map<string, { signups: number; activated: number }>()

  let totalActivated = 0
  for (const user of input.users) {
    const source = resolveActivationSource(user)
    const bucket = buckets.get(source) ?? { signups: 0, activated: 0 }
    bucket.signups += 1
    const activated =
      user.firstRatingAt != null &&
      user.firstRatingAt.getTime() - user.createdAt.getTime() >= 0 &&
      user.firstRatingAt.getTime() - user.createdAt.getTime() <= windowMs
    if (activated) {
      bucket.activated += 1
      totalActivated += 1
    }
    buckets.set(source, bucket)
  }

  const bySource: ActivationSourceRow[] = [...buckets.entries()]
    .map(([source, row]) => ({
      source,
      signups: row.signups,
      activated: row.activated,
      activationRate: pct(row.activated, row.signups),
    }))
    .sort((a, b) => {
      if (b.signups !== a.signups) return b.signups - a.signups
      return a.source.localeCompare(b.source)
    })

  // Stable empty-state labels so the UI always shows the two sentinel buckets.
  if (bySource.length === 0) {
    bySource.push(
      {
        source: PRE_TRACKING_SOURCE,
        signups: 0,
        activated: 0,
        activationRate: 0,
      },
      {
        source: DIRECT_UNKNOWN_SOURCE,
        signups: 0,
        activated: 0,
        activationRate: 0,
      },
    )
  }

  return {
    lookbackDays: input.lookbackDays,
    activationWindowHours: input.activationWindowHours ?? ACTIVATION_WINDOW_HOURS,
    since: input.since.toISOString(),
    until: input.until.toISOString(),
    totalSignups: input.users.length,
    totalActivated,
    overallActivationRate: pct(totalActivated, input.users.length),
    bySource,
  }
}
