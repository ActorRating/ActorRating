export const runtime = "nodejs"
export const dynamic = "force-dynamic"

import { NextRequest } from "next/server"
import { parseShareCardSize, shareCardDimensions } from "@/lib/share/cardSize"
import { loadFaceOffCardModel } from "@/lib/share/faceoffCardData"
import { buildFaceOffCardSvg, buildFallbackFaceOffSvg } from "@/lib/share/faceoffCardSvg"
import { guardOgRequest } from "@/lib/share/ogGuard"
import { pngResponse, svgToPng } from "@/lib/share/svgToPng"

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const size = parseShareCardSize(searchParams.get("size"))
  const dims = shareCardDimensions(size === "square" ? "portrait" : size)
  try {
    const blocked = await guardOgRequest(req)
    if (blocked) return blocked

    const pickRaw = searchParams.get("pick")
    const pick = pickRaw === "left" || pickRaw === "right" ? pickRaw : null
    const model = await loadFaceOffCardModel({
      shareId: searchParams.get("shareId") || searchParams.get("id"),
      leftId: searchParams.get("leftId"),
      rightId: searchParams.get("rightId"),
      pick,
    })
    const svg = model ? buildFaceOffCardSvg(model, size) : buildFallbackFaceOffSvg(size)
    const png = svgToPng(svg, dims.width)
    return pngResponse(png, "faceoff-verdict.png")
  } catch (error) {
    console.error("Face-Off OG error:", error instanceof Error ? error.message : error)
    try {
      const png = svgToPng(buildFallbackFaceOffSvg(size), dims.width)
      return pngResponse(png, "faceoff-verdict.png")
    } catch {
      return new Response("Face-Off card unavailable", { status: 500 })
    }
  }
}
