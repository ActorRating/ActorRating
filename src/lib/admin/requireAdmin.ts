import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAIL?.trim()
  if (!raw) return []
  return raw
    .split(",")
    .map((e) => e.toLowerCase().trim())
    .filter((e) => e.length > 0)
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const adminEmails = getAdminEmails()
  const normalized = email.toLowerCase().trim()
  return adminEmails.includes(normalized)
}

export async function requireAdminSession() {
  const session = await auth()
  const email = session?.user?.email
  if (!isAdminEmail(email)) {
    return null
  }
  return { email: email!, session }
}
