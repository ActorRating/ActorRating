/**
 * @jest-environment node
 */

import { NextRequest } from "next/server"

jest.mock("@/lib/rateLimit", () => ({
  checkRateLimit: jest.fn(async () => ({ allowed: true, remaining: 10, resetTime: new Date() })),
}))

jest.mock("@/lib/requestProtection", () => ({
  getClientIp: jest.fn(() => "127.0.0.1"),
  isLikelyAbusiveBot: jest.fn(() => false),
}))

jest.mock("@/lib/share/allowedImage", () => ({
  toEmbeddedImageDataUrl: jest.fn(async () => null),
}))

jest.mock("@/lib/faceoff/share", () => ({
  getShare: jest.fn(),
}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    faceOffVote: { findMany: jest.fn() },
    faceOffEntity: { findMany: jest.fn() },
  },
}))

jest.mock("@/lib/faceoff/portraits", () => ({
  hydrateFaceOffImages: jest.fn(async () => undefined),
}))

import { getShare } from "@/lib/faceoff/share"
import { prisma } from "@/lib/prisma"
import { GET } from "./route"
import { isPngBuffer } from "@/lib/share/svgToPng"

const getShareMock = getShare as jest.MockedFunction<typeof getShare>
const voteFindMany = prisma.faceOffVote.findMany as jest.Mock
const entityFindMany = prisma.faceOffEntity.findMany as jest.Mock

describe("GET /api/og/faceoff", () => {
  beforeEach(() => {
    getShareMock.mockReset()
    voteFindMany.mockReset()
    entityFindMany.mockReset()
    entityFindMany.mockResolvedValue([])
    voteFindMany.mockResolvedValue([])
  })

  it("returns a PNG verdict card for a shared matchup", async () => {
    getShareMock.mockResolvedValue({
      publicId: "abc123",
      mode: "performance",
      available: true,
      left: {
        id: "left-1",
        type: "performance",
        name: "Cillian Murphy",
        imageUrl: null,
        subtitle: null,
        filmTitle: "Oppenheimer",
        year: 2023,
        character: "J. Robert Oppenheimer",
        href: null,
      },
      right: {
        id: "right-1",
        type: "performance",
        name: "Robert Downey Jr.",
        imageUrl: null,
        subtitle: null,
        filmTitle: "Oppenheimer",
        year: 2023,
        character: "Lewis Strauss",
        href: null,
      },
    })
    voteFindMany.mockResolvedValue([
      { winnerId: "left-1" },
      { winnerId: "left-1" },
      { winnerId: "right-1" },
    ])

    const res = await GET(
      new NextRequest("http://localhost:3000/api/og/faceoff?shareId=abc123&size=og&pick=left", {
        headers: { "user-agent": "Mozilla/5.0" },
      }),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/png")
    const buf = Buffer.from(await res.arrayBuffer())
    expect(isPngBuffer(buf)).toBe(true)
    expect(buf.length).toBeGreaterThan(100)
  })

  it("returns OG and story PNGs for leftId/rightId fallbacks", async () => {
    entityFindMany.mockResolvedValue([
      {
        id: "left-actor",
        entityType: "ACTOR",
        displayName: "Helena Bonham Carter",
        imageUrl: null,
        subtitle: "Known for Fight Club",
        metadata: { href: "/actors/helena-bonham-carter" },
      },
      {
        id: "right-actor",
        entityType: "ACTOR",
        displayName: "Daniel Day-Lewis",
        imageUrl: null,
        subtitle: "Known for There Will Be Blood",
        metadata: { href: "/actors/daniel-day-lewis" },
      },
    ])

    for (const size of ["og", "story"] as const) {
      const res = await GET(
        new NextRequest(
          `http://localhost:3000/api/og/faceoff?leftId=left-actor&rightId=right-actor&size=${size}`,
          { headers: { "user-agent": "Mozilla/5.0" } },
        ),
      )
      expect(res.status).toBe(200)
      expect(res.headers.get("content-type")).toBe("image/png")
      const buf = Buffer.from(await res.arrayBuffer())
      expect(isPngBuffer(buf)).toBe(true)
    }
  })
})
