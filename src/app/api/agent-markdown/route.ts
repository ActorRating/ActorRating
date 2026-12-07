/**
 * Internal Markdown negotiator for agents.
 * Prefer hitting public paths with `Accept: text/markdown` (middleware rewrite).
 * Direct calls: GET /api/agent-markdown?path=/lists
 */

import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { markdownResponseHeaders } from "@/lib/markdown-for-agents/headers"
import { normalizePathname } from "@/lib/markdown-for-agents/paths"
import { resolveMarkdownForPath } from "@/lib/markdown-for-agents/resolve"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function pathFromRequest(req: NextRequest): string {
  const fromQuery = req.nextUrl.searchParams.get("path")
  if (fromQuery) return normalizePathname(fromQuery)
  const fromHeader = req.headers.get("x-markdown-path")
  if (fromHeader) return normalizePathname(fromHeader)
  return "/"
}

export async function GET(req: NextRequest) {
  const pathname = pathFromRequest(req)
  const result = await resolveMarkdownForPath(pathname, prisma)
  return new NextResponse(result.body, {
    status: result.status,
    headers: markdownResponseHeaders(),
  })
}
