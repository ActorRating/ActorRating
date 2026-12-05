/** First-party referral cookie set by `/i/<code>`. Expires in 7 days. */
export const REF_COOKIE = "ref"

/** Cookie max-age: 7 days in seconds. */
export const REF_COOKIE_MAX_AGE_SEC = 7 * 24 * 60 * 60

/** Personal invite codes are short URL-safe strings. */
export const INVITE_CODE_LENGTH = 8

export const REF_COOKIE_OPTIONS = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: REF_COOKIE_MAX_AGE_SEC,
}
