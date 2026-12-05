import { randomBytes } from "crypto"
import { INVITE_CODE_LENGTH } from "@/lib/referral/constants"

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz"

/** Generate a short lowercase alphanumeric invite code. */
export function generatePersonalInviteCode(length = INVITE_CODE_LENGTH): string {
  const bytes = randomBytes(length)
  let out = ""
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i]! % ALPHABET.length]
  }
  return out
}

/** Normalize a code from a URL or cookie: lowercase, strip junk. */
export function normalizePersonalInviteCode(raw: string | null | undefined): string {
  if (!raw) return ""
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 16)
}

export function isValidPersonalInviteCode(code: string): boolean {
  return /^[a-z0-9]{6,16}$/.test(code)
}
