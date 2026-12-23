/**
 * Rasterize SVG share cards to PNG with @resvg/resvg-js.
 * Works on self-hosted Node.js (Coolify/Linux) without a headless browser.
 */

import { existsSync } from "fs"
import path from "path"
import { Resvg } from "@resvg/resvg-js"

const FONT_FILES = [
  "LiberationSans-Regular.ttf",
  "LiberationSans-Bold.ttf",
  "LiberationSerif-Regular.ttf",
  "LiberationSerif-Bold.ttf",
]

function fontCandidates(): string[] {
  const roots = [
    path.join(process.cwd(), "public", "fonts"),
    path.join(process.cwd(), "fonts"),
    "/usr/share/fonts/truetype/liberation",
    "/usr/share/fonts/truetype/dejavu",
  ]
  const files: string[] = []
  for (const root of roots) {
    for (const name of FONT_FILES) {
      const full = path.join(root, name)
      if (existsSync(full)) files.push(full)
    }
    const dejavu = path.join(root, "DejaVuSans.ttf")
    const dejavuBold = path.join(root, "DejaVuSans-Bold.ttf")
    if (existsSync(dejavu)) files.push(dejavu)
    if (existsSync(dejavuBold)) files.push(dejavuBold)
  }
  return [...new Set(files)]
}

export function svgToPng(svg: string, width: number): Buffer {
  const fontFiles = fontCandidates()
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: {
      fontFiles,
      loadSystemFonts: fontFiles.length === 0,
      defaultFontFamily: "Liberation Sans",
    },
  })
  return Buffer.from(resvg.render().asPng())
}

export const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

export function isPngBuffer(buf: Buffer): boolean {
  return buf.length >= 8 && buf.subarray(0, 8).equals(PNG_MAGIC)
}

export function pngResponse(png: Buffer, filename?: string): Response {
  const headers: Record<string, string> = {
    "Content-Type": "image/png",
    "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
  }
  if (filename) {
    headers["Content-Disposition"] = `inline; filename="${filename}"`
  }
  return new Response(new Uint8Array(png), { status: 200, headers })
}
