import { prisma } from "@/lib/prisma"

export interface RateLimitConfig {
  windowMs: number // Time window in milliseconds
  maxRequests: number // Maximum requests per window
}

const RATE_LIMITS: Record<string, RateLimitConfig> = {
  /**
   * Rating write burst window (signed-in keyed by user id; guests by IP).
   * Sized so a normal human session never trips it (e.g. classmates on shared school IPs).
   */
  rating: { windowMs: 10 * 60 * 1000, maxRequests: 60 },
  /** Anti-bot hourly ceiling for rating writes */
  ratingHourly: { windowMs: 60 * 60 * 1000, maxRequests: 300 },
  /** Share-image generation — kept separate so rating-submit tuning does not change it */
  shareGenerate: { windowMs: 60 * 1000, maxRequests: 10 },
  byLookup: { windowMs: 60 * 1000, maxRequests: 120 },
  og: { windowMs: 60 * 1000, maxRequests: 60 },
  profileUpdate: { windowMs: 60 * 1000, maxRequests: 10 },
  onboardingComplete: { windowMs: 60 * 1000, maxRequests: 12 },
  usernameCheck: { windowMs: 60 * 1000, maxRequests: 45 },
  emailLookup: { windowMs: 60 * 1000, maxRequests: 12 },
  profileUpdateCooldown: { windowMs: 15 * 1000, maxRequests: 1 },
  usernameCheckCooldown: { windowMs: 2 * 1000, maxRequests: 1 },
  faceoffSession: { windowMs: 60 * 1000, maxRequests: 30 },
  faceoffNext: { windowMs: 60 * 1000, maxRequests: 60 },
  faceoffVote: { windowMs: 60 * 1000, maxRequests: 40 },
  faceoffVoteHourly: { windowMs: 60 * 60 * 1000, maxRequests: 180 },
  faceoffPrefs: { windowMs: 60 * 1000, maxRequests: 20 },
  /** ActorRating Plus waitlist reservations */
  plusReservation: { windowMs: 60 * 1000, maxRequests: 10 },
  /** Paid clip feedback pre-sell order creation */
  feedbackOrder: { windowMs: 60 * 1000, maxRequests: 8 },
}

function getWindowBucket(windowMs: number): Date {
  return new Date(Math.floor(Date.now() / windowMs) * windowMs)
}

async function checkRateLimitKey(
  key: string,
  action: keyof typeof RATE_LIMITS
): Promise<{ allowed: boolean; remaining: number; resetTime: Date }> {
  const config = RATE_LIMITS[action]
  if (!config) {
    return { allowed: true, remaining: 999, resetTime: new Date() }
  }

  const windowStart = new Date(Date.now() - config.windowMs)

  const currentCount = await prisma.rateLimit.aggregate({
    where: {
      ip: key,
      action,
      windowStart: {
        gte: windowStart,
      },
    },
    _sum: {
      count: true,
    },
  })

  const currentRequests = currentCount._sum.count || 0

  if (currentRequests >= config.maxRequests) {
    const nextWindowStart = new Date(windowStart.getTime() + config.windowMs)
    return {
      allowed: false,
      remaining: 0,
      resetTime: nextWindowStart,
    }
  }

  const bucketStart = getWindowBucket(config.windowMs)
  await prisma.rateLimit.upsert({
    where: {
      ip_action_windowStart: {
        ip: key,
        action,
        windowStart: bucketStart,
      },
    },
    update: {
      count: {
        increment: 1,
      },
      updatedAt: new Date(),
    },
    create: {
      ip: key,
      action,
      windowStart: bucketStart,
      count: 1,
    },
  })

  return {
    allowed: true,
    remaining: config.maxRequests - currentRequests - 1,
    resetTime: new Date(Date.now() + config.windowMs),
  }
}

export async function checkRateLimit(
  ip: string,
  action: keyof typeof RATE_LIMITS
): Promise<{ allowed: boolean; remaining: number; resetTime: Date }> {
  return checkRateLimitKey(`ip:${ip}`, action)
}

export async function checkRateLimitScopes(params: {
  ip: string
  action: keyof typeof RATE_LIMITS
  userId?: string | null
  anonId?: string | null
}): Promise<{ allowed: boolean; remaining: number; resetTime: Date }> {
  const ipResult = await checkRateLimitKey(`ip:${params.ip}`, params.action)
  if (!ipResult.allowed) return ipResult

  if (params.userId) {
    const userResult = await checkRateLimitKey(`user:${params.userId}`, params.action)
    if (!userResult.allowed) return userResult
    return userResult.remaining < ipResult.remaining ? userResult : ipResult
  }

  if (params.anonId) {
    const anonResult = await checkRateLimitKey(`anon:${params.anonId}`, params.action)
    if (!anonResult.allowed) return anonResult
    return anonResult.remaining < ipResult.remaining ? anonResult : ipResult
  }

  return ipResult
}

/**
 * Burst + hourly caps for rating submission endpoints.
 * Signed-in users are keyed by user id only (not IP) so shared NAT/school IPs
 * do not throttle classmates together. Guests remain IP-based (plus anon id).
 */
export async function checkRatingSubmissionLimits(params: {
  ip: string
  userId?: string | null
  anonId?: string | null
}): Promise<{ allowed: boolean; remaining: number; resetTime: Date }> {
  if (params.userId) {
    const burst = await checkRateLimitKey(`user:${params.userId}`, "rating")
    if (!burst.allowed) return burst
    return checkRateLimitKey(`user:${params.userId}`, "ratingHourly")
  }

  const burst = await checkRateLimit(params.ip, "rating")
  if (!burst.allowed) return burst

  return checkRateLimitScopes({
    ip: params.ip,
    action: "ratingHourly",
    anonId: params.anonId,
  })
}

export async function cleanupOldRateLimits() {
  const oldestAllowedTime = new Date(Date.now() - 24 * 60 * 60 * 1000) // 24 hours ago
  
  await prisma.rateLimit.deleteMany({
    where: {
      createdAt: {
        lt: oldestAllowedTime
      }
    }
  })
} 