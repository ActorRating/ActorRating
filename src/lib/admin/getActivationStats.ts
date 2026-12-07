import { prisma } from "@/lib/prisma"
import { adminVisibleUserWhere } from "@/lib/admin/hidden-users"
import {
  aggregateActivationStats,
  DEFAULT_SIGNUP_LOOKBACK_DAYS,
  type ActivationStats,
} from "@/lib/admin/activation-stats"

export {
  ACTIVATION_WINDOW_HOURS,
  DEFAULT_SIGNUP_LOOKBACK_DAYS,
  aggregateActivationStats,
  parseActivationLookbackDays,
  type ActivationSourceRow,
  type ActivationStats,
} from "@/lib/admin/activation-stats"

export async function getActivationStats(
  lookbackDays: number = DEFAULT_SIGNUP_LOOKBACK_DAYS,
): Promise<ActivationStats> {
  const until = new Date()
  const since = new Date(until.getTime() - lookbackDays * 24 * 60 * 60 * 1000)
  const visible = adminVisibleUserWhere()

  const users = await prisma.user.findMany({
    where: {
      AND: [visible, { createdAt: { gte: since, lte: until } }],
    },
    select: {
      createdAt: true,
      signupAttributionCapturedAt: true,
      signupUtmSource: true,
      signupReferralCode: true,
      signupReferrerDomain: true,
      ratings: {
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { createdAt: true },
      },
    },
  })

  return aggregateActivationStats({
    users: users.map((u) => ({
      createdAt: u.createdAt,
      signupAttributionCapturedAt: u.signupAttributionCapturedAt,
      signupUtmSource: u.signupUtmSource,
      signupReferralCode: u.signupReferralCode,
      signupReferrerDomain: u.signupReferrerDomain,
      firstRatingAt: u.ratings[0]?.createdAt ?? null,
    })),
    lookbackDays,
    since,
    until,
  })
}
