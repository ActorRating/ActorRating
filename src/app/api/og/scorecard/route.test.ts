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
  isAllowedShareImageUrl: jest.fn(() => false),
}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    movie: { findFirst: jest.fn() },
    actor: { findFirst: jest.fn() },
    rating: { findFirst: jest.fn(), findMany: jest.fn() },
    performance: { findFirst: jest.fn() },
  },
}))

import { prisma } from "@/lib/prisma"
import { GET } from "./route"
import { isPngBuffer } from "@/lib/share/svgToPng"

const prismaMock = prisma as unknown as {
  movie: { findFirst: jest.Mock }
  actor: { findFirst: jest.Mock }
  rating: { findFirst: jest.Mock; findMany: jest.Mock }
  performance: { findFirst: jest.Mock }
}

function request(path: string) {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: { "user-agent": "Mozilla/5.0" },
  })
}

describe("GET /api/og/scorecard", () => {
  beforeEach(() => {
    prismaMock.movie.findFirst.mockReset()
    prismaMock.actor.findFirst.mockReset()
    prismaMock.rating.findFirst.mockReset()
    prismaMock.rating.findMany.mockReset()
    prismaMock.performance.findFirst.mockReset()
  })

  it("returns a PNG community scorecard with fallback initials when the portrait is missing", async () => {
    prismaMock.movie.findFirst.mockResolvedValue({
      id: "m1",
      title: "Oppenheimer",
      year: 2023,
      slug: "oppenheimer-2023",
    })
    prismaMock.actor.findFirst.mockResolvedValue({
      id: "a1",
      name: "Cillian Murphy",
      slug: "cillian-murphy",
      imageUrl: null,
    })
    prismaMock.performance.findFirst.mockResolvedValue({ character: "J. Robert Oppenheimer" })
    prismaMock.rating.findMany.mockResolvedValue(
      Array.from({ length: 4 }, () => ({
        emotionalRangeDepth: 80,
        characterBelievability: 82,
        technicalSkill: 78,
        screenPresence: 85,
        chemistryInteraction: 80,
        updatedAt: new Date(),
      })),
    )

    const res = await GET(request("/api/og/scorecard?movie=oppenheimer-2023&actor=cillian-murphy&size=og"))
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/png")
    const buf = Buffer.from(await res.arrayBuffer())
    expect(buf.length).toBeGreaterThan(100)
    expect(isPngBuffer(buf)).toBe(true)
  })

  it("renders a personal scorecard with the debate hook when community stats exist", async () => {
    prismaMock.rating.findFirst.mockResolvedValue({
      id: "r1",
      slug: "demo-123",
      actorId: "a1",
      movieId: "m1",
      emotionalRangeDepth: 90,
      characterBelievability: 88,
      technicalSkill: 86,
      screenPresence: 92,
      chemistryInteraction: 84,
      shareScore: 88,
      weightedScore: 88,
      roleName: "J. Robert Oppenheimer",
      actor: { name: "Cillian Murphy", imageUrl: null },
      movie: { title: "Oppenheimer", year: 2023 },
    })
    prismaMock.rating.findMany.mockResolvedValue(
      Array.from({ length: 5 }, () => ({
        emotionalRangeDepth: 70,
        characterBelievability: 70,
        technicalSkill: 70,
        screenPresence: 70,
        chemistryInteraction: 70,
        updatedAt: new Date(),
      })),
    )
    prismaMock.performance.findFirst.mockResolvedValue({ character: "J. Robert Oppenheimer" })

    const res = await GET(request("/api/og/scorecard?ratingId=demo-123&size=portrait"))
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/png")
    const buf = Buffer.from(await res.arrayBuffer())
    expect(isPngBuffer(buf)).toBe(true)
  })
})
