import NextAuth from "next-auth"
import type { NextAuthConfig } from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import EmailProvider from "next-auth/providers/email"
import GoogleProvider from "next-auth/providers/google"
import { prisma } from "@/lib/prisma"
import { sendMagicLinkEmail } from "@/lib/magicLinkEmail"
import { getRequestIp, isDisposableEmail, validateMagicLinkRequest } from "@/lib/authGuards"
import type { SMTPTransport } from "nodemailer/lib/smtp-transport"
import { authConfig } from "./auth.config"
import { cookies } from "next/headers"
import { AR_SRC_COOKIE, isValidSource } from "@/lib/tracking/source"
import { readSignupUtmFromCookieStore } from "@/lib/tracking/attribution-cookies"
import { readSignupAttributionExtrasFromCookieStore } from "@/lib/tracking/signup-attribution"
import {
  clearPendingSignupCookie,
  readPendingSignupCookie,
} from "@/lib/auth/pendingSignup"
import { isValidUsername } from "@/lib/validation/username"
import { containsBadWord } from "@/lib/validation/sanitizeName"
import {
  assertInviteAvailable,
  isInviteGateEnabled,
  issueInvites,
  redeemInvite,
} from "@/lib/invites"
import { readReferralCookie } from "@/lib/referral/cookie"
import { attributePersonalInvite } from "@/lib/referral/service"
import { REF_COOKIE } from "@/lib/referral/constants"

const emailFrom = process.env.AUTH_EMAIL_FROM || process.env.EMAIL_FROM
const emailServer = process.env.AUTH_EMAIL_SERVER || process.env.EMAIL_SERVER
const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim()
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
const isProduction = process.env.NODE_ENV === "production"
// Enable auth debug logs in dev, or when AUTH_DEBUG=true is set in production
const authDebug = !isProduction || process.env.AUTH_DEBUG === "true"

const fallbackDevServer: SMTPTransport.Options = { jsonTransport: true }
const resolvedEmailServer = emailServer || (!isProduction ? fallbackDevServer : undefined)
const resolvedEmailFrom = emailFrom || (!isProduction ? "ActorRating Dev <dev@localhost>" : undefined)

function validateAuthEnv(): {
  emailServer?: string | SMTPTransport.Options
  emailFrom?: string
} {
  // Build-safe: never throw at import time; only validate when provider is used.
  if (!resolvedEmailServer || !resolvedEmailFrom) {
    return {}
  }
  return {
    emailServer: resolvedEmailServer,
    emailFrom: resolvedEmailFrom,
  }
}
const runtimeAuthEnv = validateAuthEnv()

async function getAcquisitionSourceFromCookie(): Promise<string | null> {
  try {
    const store = await cookies()
    const raw = store.get(AR_SRC_COOKIE)?.value ?? null
    return isValidSource(raw) ? raw : null
  } catch {
    return null
  }
}

async function getSignupUtmFromCookies() {
  try {
    const store = await cookies()
    return readSignupUtmFromCookieStore(store)
  } catch {
    return {
      signupUtmSource: null,
      signupUtmMedium: null,
      signupUtmCampaign: null,
      signupUtmTerm: null,
      signupUtmContent: null,
    }
  }
}

async function getSignupAttributionExtrasFromCookies() {
  try {
    const store = await cookies()
    return readSignupAttributionExtrasFromCookieStore(store)
  } catch {
    return {
      signupReferralCode: null,
      signupReferrerDomain: null,
    }
  }
}

async function getReferralCodeFromCookie(): Promise<string | null> {
  try {
    const store = await cookies()
    return readReferralCookie(store)
  } catch {
    return null
  }
}

async function attributeReferralOnSignup(userId: string) {
  try {
    const refCode = await getReferralCodeFromCookie()
    if (!refCode) return
    await attributePersonalInvite({ inviteeId: userId, refCode })
    // Clear the first-party ref cookie after attempting attribution.
    try {
      const store = await cookies()
      store.set(REF_COOKIE, "", { path: "/", maxAge: 0 })
    } catch {
      /* cookie store may be read-only in some auth paths */
    }
  } catch (error) {
    console.error("[auth] personal invite attribution failed:", error)
  }
}

async function resolvePendingSignupFields(email: string | null | undefined) {
  const pending = await readPendingSignupCookie()
  if (!pending) {
    return {
      username: null as string | null,
      termsAcceptedAt: null as Date | null,
      onboardingCompleted: false,
      inviteCode: null as string | null,
    }
  }

  const normalizedEmail = email?.trim().toLowerCase() ?? ""
  if (pending.email && pending.email !== normalizedEmail) {
    return {
      username: null as string | null,
      termsAcceptedAt: null as Date | null,
      onboardingCompleted: false,
      inviteCode: null as string | null,
    }
  }

  if (!isValidUsername(pending.username) || containsBadWord(pending.username)) {
    return {
      username: null as string | null,
      termsAcceptedAt: null as Date | null,
      onboardingCompleted: false,
      inviteCode: null as string | null,
    }
  }

  const taken = await prisma.user.findUnique({
    where: { username: pending.username },
    select: { id: true },
  })
  if (taken) {
    return {
      username: null as string | null,
      termsAcceptedAt: null as Date | null,
      onboardingCompleted: false,
      inviteCode: null as string | null,
    }
  }

  return {
    username: pending.username,
    termsAcceptedAt: new Date(),
    onboardingCompleted: true,
    inviteCode: pending.inviteCode ?? null,
  }
}

function createAdapter() {
  const base = PrismaAdapter(prisma)
  return {
    ...base,
    async createUser(data: any) {
      const cookieSource = await getAcquisitionSourceFromCookie()
      const finalSource = isValidSource(cookieSource) ? cookieSource : null
      const signupUtm = await getSignupUtmFromCookies()
      const signupExtras = await getSignupAttributionExtrasFromCookies()
      const attributionFields = {
        ...signupUtm,
        ...signupExtras,
        signupAttributionCapturedAt: new Date(),
      }
      const pendingFields = await resolvePendingSignupFields(data?.email)

      if (isInviteGateEnabled()) {
        if (!pendingFields.inviteCode) {
          throw new Error("INVITE_REQUIRED")
        }
        const inviteCheck = await assertInviteAvailable(pendingFields.inviteCode)
        if (!inviteCheck.ok) {
          throw new Error("INVITE_INVALID")
        }
      }

      try {
        const user = await prisma.user.create({
          data: {
            ...data,
            username: pendingFields.username ?? undefined,
            termsAcceptedAt: pendingFields.termsAcceptedAt ?? undefined,
            onboardingCompleted: pendingFields.onboardingCompleted,
            name: data?.name || pendingFields.username || null,
            source: finalSource,
            ...attributionFields,
            firstSeenAt: new Date(),
          },
        })

        if (pendingFields.inviteCode) {
          await redeemInvite({ code: pendingFields.inviteCode, userId: user.id })
        }
        await issueInvites(user.id)
        await attributeReferralOnSignup(user.id)

        if (pendingFields.onboardingCompleted) {
          await clearPendingSignupCookie()
        }
        return user
      } catch (error) {
        if (
          error instanceof Error &&
          (error.message === "INVITE_REQUIRED" || error.message === "INVITE_INVALID")
        ) {
          throw error
        }
        // Username race: create without pending fields so auth still succeeds —
        // but never when invite gate is on (would bypass redemption).
        if (isInviteGateEnabled()) {
          throw error
        }
        console.error("[auth] createUser with pending signup failed, retrying bare:", error)
        const user = await prisma.user.create({
          data: {
            ...data,
            source: finalSource,
            ...attributionFields,
            firstSeenAt: new Date(),
          },
        })
        await issueInvites(user.id)
        await attributeReferralOnSignup(user.id)
        return user
      }
    },
  }
}

export const authOptions: NextAuthConfig = {
  // Spread the Edge-safe config so pages + authorized callback are shared
  // between middleware and the full server-side auth instance.
  ...authConfig,
  trustHost: true,
  adapter: createAdapter(),
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  // Do NOT override cookies — let NextAuth auto-detect the correct cookie name
  // and Secure flag based on the request protocol. Manual __Secure- overrides
  // break session persistence behind reverse proxies (e.g. Coolify) that
  // terminate TLS before the container.
  providers: [
    ...(googleClientId && googleClientSecret
      ? [
          GoogleProvider({
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            // Required for OAuth when a User with the same email already exists (e.g. magic link first).
            // signIn does not throw on provider differences; the adapter must be allowed to attach the OAuth account.
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    ...(runtimeAuthEnv.emailServer && runtimeAuthEnv.emailFrom
      ? [
          EmailProvider({
            from: runtimeAuthEnv.emailFrom!,
            server: runtimeAuthEnv.emailServer!,
            maxAge: 15 * 60,
            async sendVerificationRequest(params) {
              const email = params.identifier.trim().toLowerCase()
              const ip = getRequestIp(params.request)
              const guard = validateMagicLinkRequest({
                email,
                ip,
                request: params.request,
              })
              if (!guard.allowed) {
                throw new Error(guard.code)
              }
              // Sign-in only mails existing accounts. New people go through /auth/register,
              // which uses the signup-success callback and still creates the user.
              const callbackUrl = new URL(params.url).searchParams.get("callbackUrl") || ""
              const isSignup = callbackUrl.includes("/auth/signup-success")
              if (!isSignup) {
                const existing = await prisma.user.findUnique({
                  where: { email },
                  select: { id: true },
                })
                if (!existing) {
                  throw new Error("NO_ACCOUNT")
                }
              }
              await sendMagicLinkEmail(params)
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    // authorized is used by the middleware path (auth.config.ts); include it
    // here so a single NextAuth instance stays consistent.
    ...authConfig.callbacks,
    async redirect({ url, baseUrl }) {
      const base = baseUrl.replace(/\/$/, "")
      // Resolve relative URLs (e.g. callbackUrl: "/auth/signin") to an absolute path.
      const path = url.startsWith(base) ? url.slice(base.length) : url
      // Honour explicit auth-page redirects so that signOut({ callbackUrl: "/auth/signin" })
      // actually lands on the sign-in page instead of being overridden by /post-auth.
      if (path.startsWith("/auth/")) {
        return `${base}${path}`
      }
      // All other sign-in callbacks go through post-auth → dashboard.
      return `${base}/post-auth`
    },
    async signIn({ user, account, profile }) {
      // Policy-only rejection (never use provider mismatch to block; that breaks OAuth callback + session cookie).
      if (user?.email && isDisposableEmail(user.email)) {
        throw new Error("DISPOSABLE_EMAIL")
      }

      const provider = account?.provider
      const providerAccountId = account?.providerAccountId
      const email = user?.email?.toLowerCase().trim() ?? null

      if (!provider || !providerAccountId) {
        if (authDebug) {
          console.log("[auth][signIn] allow: no provider account yet", { provider, email, hasProfile: !!profile })
        }
        return true
      }

      const linkedAccount = await prisma.account.findUnique({
        where: { provider_providerAccountId: { provider, providerAccountId } },
        select: { userId: true },
      })
      if (linkedAccount) {
        if (authDebug) {
          console.log("[auth][signIn] allow: account already linked", {
            provider,
            providerAccountId,
            userId: linkedAccount.userId,
            email,
          })
        }
        return true
      }

      if (email) {
        const emailOwner = await prisma.user.findUnique({
          where: { email },
          select: { id: true, accounts: { select: { provider: true, providerAccountId: true } } },
        })
        if (emailOwner) {
          const hasSameProvider = emailOwner.accounts.some((a) => a.provider === provider)
          if (authDebug) {
            console.warn("[auth][signIn] user exists for email — allowing (no block)", {
              email,
              provider,
              userId: emailOwner.id,
              hasSameProvider,
              existingAccounts: emailOwner.accounts,
            })
          } else {
            console.warn("[auth][signIn] user exists; allowing", { provider, userId: emailOwner.id, hasSameProvider })
          }
        } else {
          // Brand-new account path — enforce invite when gate is on.
          if (isInviteGateEnabled()) {
            const pending = await readPendingSignupCookie()
            if (!pending?.inviteCode) {
              throw new Error("INVITE_REQUIRED")
            }
            const inviteCheck = await assertInviteAvailable(pending.inviteCode)
            if (!inviteCheck.ok) {
              throw new Error("INVITE_INVALID")
            }
          }
          if (authDebug) {
            console.log("[auth][signIn] no user for email; new sign-up path", { email, provider })
          }
        }
      } else if (authDebug) {
        console.log("[auth][signIn] no email on user; allow", { provider, providerAccountId, hasProfile: !!profile })
      }

      if (authDebug) {
        console.log("[auth][signIn] allow", { provider, email, hasProfile: !!profile })
      }
      return true
    },
    async jwt({ token, user, account, trigger }) {
      if (user?.email) {
        token.email = user.email.toLowerCase().trim()
      }
      if (user?.name) {
        token.name = user.name
      }
      if (account?.provider && account?.providerAccountId) {
        token.authProvider = account.provider
        token.authProviderAccountId = account.providerAccountId
      }

      // Keep username on the JWT for the shared navbar (Profile @handle).
      // Refresh on sign-in/update, or when still missing (e.g. just finished signup).
      const email = typeof token.email === "string" ? token.email.toLowerCase().trim() : null
      if (email && (user || trigger === "update" || !token.username)) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { email },
            select: { username: true },
          })
          token.username = dbUser?.username ?? null
        } catch (error) {
          console.error("[auth][jwt] username lookup failed", error)
        }
      }

      // Always log on sign-in (when user/account are present) for diagnostics.
      if (user || account) {
        console.log("[auth][jwt] ✓ token issued on sign-in", {
          sub: token.sub,
          email: token.email,
          provider: token.authProvider,
        })
      } else if (authDebug) {
        console.log("[auth][jwt] token refreshed", { sub: token.sub, email: token.email })
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        // Explicitly carry token.sub → session.user.id so that server components
        // which call auth() always get a populated user.id (token.sub is the
        // database user ID set by NextAuth on initial sign-in via PrismaAdapter).
        if (token.sub) {
          session.user.id = token.sub
        }
        // Ensure email is always present — fall back through token then existing value.
        session.user.email =
          (token.email as string | undefined) ?? session.user.email ?? null
        // Preserve real names only; never force a placeholder like "User".
        session.user.name =
          (token.name as string | undefined) ?? session.user.name ?? null
        session.user.username =
          typeof token.username === "string" ? token.username : token.username ?? null
      }
      // Always log — this is the ground truth for "did a session get created".
      console.log("[auth][session] ✓ session created", {
        sub: token.sub,
        email: session.user?.email,
        hasName: !!session.user?.name,
        provider: token.authProvider,
        exp: session.expires,
      })
      return session
    },
  },
}

export const { handlers, auth, signIn, signOut } = NextAuth(authOptions)
