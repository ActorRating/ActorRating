export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireAdminSession } from "@/lib/admin/requireAdmin"
import { LEADERBOARD_TIMEZONE } from "@/lib/leaderboard/constants"
import { getIstanbulWeekBounds, zonedCivilToUtc } from "@/lib/leaderboard/week"
import { isValidWeekStartKey } from "@/lib/performance-of-the-week/pick"
import {
  invalidatePerformanceOfTheWeekCache,
  resolvePerformanceOfTheWeek,
} from "@/lib/performance-of-the-week/resolve"

function weekBoundsFromKey(weekStartKey: string) {
  const [y, m, d] = weekStartKey.split("-").map(Number)
  const mondayNoon = zonedCivilToUtc(y, m, d, 12, 0, 0, 0, LEADERBOARD_TIMEZONE)
  return getIstanbulWeekBounds(mondayNoon)
}

async function resolveCanonicalPerformanceId(
  actorId: string,
  movieId: string,
): Promise<string | null> {
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT p.id
    FROM "Performance" p
    WHERE p."actorId" = ${actorId} AND p."movieId" = ${movieId}
    ORDER BY
      CASE
        WHEN p.tier IN ('LEAD', 'SUPPORTING') THEN 0
        WHEN p.tier IS NOT NULL AND p.tier::text <> 'MINOR' THEN 1
        WHEN p.tier = 'MINOR' THEN 2
        ELSE 3
      END,
      CASE WHEN p."userId" = 'uuid-from-auth-users' THEN 0 ELSE 1 END,
      p."order" ASC NULLS LAST,
      p."createdAt" ASC
    LIMIT 1
  `
  return rows[0]?.id ?? null
}

export async function GET(request: NextRequest) {
  const admin = await requireAdminSession()
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const weekParam = request.nextUrl.searchParams.get("weekStartKey")?.trim() || ""
    const current = getIstanbulWeekBounds()
    const weekStartKey =
      weekParam && isValidWeekStartKey(weekParam) ? weekParam : current.weekStartKey

    const resolved = await resolvePerformanceOfTheWeek(
      weekStartKey === current.weekStartKey
        ? new Date()
        : weekBoundsFromKey(weekStartKey).start,
    )

    const pins = await prisma.performanceOfTheWeekPin.findMany({
      orderBy: { weekStartKey: "desc" },
      take: 12,
      select: {
        id: true,
        weekStartKey: true,
        performanceId: true,
        note: true,
        pinnedByEmail: true,
        updatedAt: true,
        performance: {
          select: {
            id: true,
            character: true,
            actor: { select: { id: true, name: true, slug: true } },
            movie: {
              select: {
                id: true,
                title: true,
                year: true,
                slug: true,
                posterUrl: true,
              },
            },
          },
        },
      },
    })

    return NextResponse.json({
      currentWeekStartKey: current.weekStartKey,
      weekStartKey,
      resolved,
      pins,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const missingTable =
      msg.includes("PerformanceOfTheWeekPin") ||
      msg.includes("does not exist") ||
      msg.includes("P2021")
    return NextResponse.json(
      {
        error: missingTable
          ? "PerformanceOfTheWeekPin table missing — run prisma migrate deploy on the server."
          : msg,
      },
      { status: missingTable ? 503 : 500 },
    )
  }
}

export async function PUT(request: NextRequest) {
  const admin = await requireAdminSession()
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = (await request.json()) as {
      weekStartKey?: string
      performanceId?: string
      actorId?: string
      movieId?: string
      note?: string | null
    }

    const rawWeekKey = body.weekStartKey?.trim() || ""
    if (!isValidWeekStartKey(rawWeekKey)) {
      return NextResponse.json(
        { error: "weekStartKey must be YYYY-MM-DD (Istanbul Monday)" },
        { status: 400 },
      )
    }
    // Normalize any calendar date to that week's Istanbul Monday key.
    const weekStartKey = weekBoundsFromKey(rawWeekKey).weekStartKey

    let performanceId = body.performanceId?.trim() || ""
    if (!performanceId && body.actorId && body.movieId) {
      performanceId =
        (await resolveCanonicalPerformanceId(body.actorId, body.movieId)) || ""
    }
    if (!performanceId) {
      return NextResponse.json(
        { error: "performanceId (or actorId + movieId) is required" },
        { status: 400 },
      )
    }

    const perf = await prisma.performance.findUnique({
      where: { id: performanceId },
      select: {
        id: true,
        movie: { select: { isFeaturette: true } },
      },
    })
    if (!perf || perf.movie.isFeaturette) {
      return NextResponse.json({ error: "Performance not found" }, { status: 404 })
    }

    const note =
      typeof body.note === "string" ? body.note.trim().slice(0, 280) || null : null

    const pin = await prisma.performanceOfTheWeekPin.upsert({
      where: { weekStartKey },
      create: {
        weekStartKey,
        performanceId,
        note,
        pinnedByEmail: admin.email,
      },
      update: {
        performanceId,
        note,
        pinnedByEmail: admin.email,
      },
      select: {
        id: true,
        weekStartKey: true,
        performanceId: true,
        note: true,
        pinnedByEmail: true,
        updatedAt: true,
      },
    })

    await invalidatePerformanceOfTheWeekCache(weekStartKey)

    return NextResponse.json({ pin })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await requireAdminSession()
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const weekStartKey =
      request.nextUrl.searchParams.get("weekStartKey")?.trim() || ""

    if (!isValidWeekStartKey(weekStartKey)) {
      return NextResponse.json(
        { error: "weekStartKey must be YYYY-MM-DD (Istanbul Monday)" },
        { status: 400 },
      )
    }

    await prisma.performanceOfTheWeekPin.deleteMany({ where: { weekStartKey } })
    await invalidatePerformanceOfTheWeekCache(weekStartKey)

    return NextResponse.json({ ok: true, weekStartKey })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
