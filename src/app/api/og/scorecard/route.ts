export const runtime = "nodejs"
export const dynamic = "force-dynamic"

import { NextRequest } from "next/server"
import { COMMUNITY_STAT_FIELDS, type CommunityStatField } from "@/lib/ratings/community-stats"
import { parseShareCardSize, shareCardDimensions } from "@/lib/share/cardSize"
import { guardOgRequest } from "@/lib/share/ogGuard"
import { loadScorecardModel } from "@/lib/share/scorecardData"
import { buildFallbackScorecardSvg, buildScorecardSvg } from "@/lib/share/scorecardSvg"
import { pngResponse, svgToPng } from "@/lib/share/svgToPng"
import { scorecardDownloadName } from "@/lib/share/cardUrls"

function num(value: string | null): number | null {
  if (value == null || value.trim() === "") return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export async function GET(req: NextRequest) {
  const size = parseShareCardSize(new URL(req.url).searchParams.get("size"))
  const dims = shareCardDimensions(size)
  try {
    const blocked = await guardOgRequest(req)
    if (blocked) return blocked

    const { searchParams } = new URL(req.url)
    const criteria: Partial<Record<CommunityStatField, number | null>> = {}
    for (const field of COMMUNITY_STAT_FIELDS) {
      criteria[field] = num(searchParams.get(field))
    }

    const model = await loadScorecardModel({
      movie: searchParams.get("movie"),
      actor: searchParams.get("actor"),
      ratingId: searchParams.get("ratingId"),
      actorName: searchParams.get("actorName"),
      movieTitle: searchParams.get("movieTitle"),
      movieYear: num(searchParams.get("movieYear")),
      roleName: searchParams.get("roleName"),
      actorImageUrl: searchParams.get("actorImageUrl"),
      score: num(searchParams.get("score")),
      criteria,
    })

    const svg = model ? buildScorecardSvg(model, size) : buildFallbackScorecardSvg(size)
    const png = svgToPng(svg, dims.width)
    const filename = scorecardDownloadName(searchParams.get("actor"), searchParams.get("movie"))
    return pngResponse(png, filename)
  } catch (error) {
    console.error("Scorecard OG error:", error instanceof Error ? error.message : error)
    try {
      const png = svgToPng(buildFallbackScorecardSvg(size), dims.width)
      return pngResponse(png, "actorrating-scorecard.png")
    } catch {
      return new Response("Scorecard unavailable", { status: 500 })
    }
  }
}
