import { NextRequest } from "next/server"
import { checkRateLimit } from "@/lib/rateLimit"
import { getClientIp, isLikelyAbusiveBot } from "@/lib/requestProtection"

export async function guardOgRequest(req: NextRequest): Promise<Response | null> {
  if (isLikelyAbusiveBot(req)) {
    return new Response("Forbidden", { status: 403 })
  }
  const clientIp = getClientIp(req)
  const limit = await checkRateLimit(clientIp, "og")
  if (!limit.allowed) {
    return new Response("Too many requests", { status: 429 })
  }
  return null
}
