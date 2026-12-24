/**
 * @jest-environment node
 */

jest.mock("@/lib/share/allowedImage", () => ({
  toEmbeddedImageDataUrl: jest.fn(async () => null),
}))

jest.mock("@/lib/faceoff/share", () => ({
  getShare: jest.fn(),
}))

jest.mock("@/lib/faceoff/portraits", () => ({
  hydrateFaceOffImages: jest.fn(async () => undefined),
}))

jest.mock("@/lib/prisma", () => ({
  prisma: {
    faceOffVote: { findMany: jest.fn() },
    faceOffEntity: { findMany: jest.fn() },
  },
}))

import { getShare } from "@/lib/faceoff/share"
import { prisma } from "@/lib/prisma"
import { loadFaceOffCardModel } from "@/lib/share/faceoffCardData"
import { faceOffSideLines } from "@/lib/share/faceoffCardSvg"

const getShareMock = getShare as jest.MockedFunction<typeof getShare>
const entityFindMany = prisma.faceOffEntity.findMany as jest.Mock
const voteFindMany = prisma.faceOffVote.findMany as jest.Mock

describe("loadFaceOffCardModel", () => {
  beforeEach(() => {
    getShareMock.mockReset()
    entityFindMany.mockReset()
    voteFindMany.mockReset()
    voteFindMany.mockResolvedValue([])
  })

  it("fills missing performance role and film from the database", async () => {
    entityFindMany
      .mockResolvedValueOnce([
        {
          id: "perf-left",
          entityType: "PERFORMANCE",
          displayName: "Helena Bonham Carter",
          imageUrl: null,
          subtitle: "Marla Singer · 1999",
          metadata: {},
        },
        {
          id: "perf-right",
          entityType: "PERFORMANCE",
          displayName: "Edward Norton",
          imageUrl: null,
          subtitle: null,
          metadata: {},
        },
      ])
      .mockResolvedValueOnce([
        {
          id: "perf-left",
          subtitle: "Marla Singer · 1999",
          metadata: {},
          actor: null,
          performance: { character: "Marla Singer", movie: { title: "Fight Club", year: 1999 } },
        },
        {
          id: "perf-right",
          subtitle: null,
          metadata: {},
          actor: null,
          performance: { character: "The Narrator", movie: { title: "Fight Club", year: 1999 } },
        },
      ])

    const model = await loadFaceOffCardModel({ leftId: "perf-left", rightId: "perf-right" })
    expect(model?.left.roleName).toBe("Marla Singer")
    expect(model?.left.filmTitle).toBe("Fight Club")
    expect(model?.left.year).toBe(1999)
    expect(faceOffSideLines(model!.left)).toEqual({
      primary: "as Marla Singer",
      secondary: "Fight Club (1999)",
    })
    expect(faceOffSideLines(model!.right)).toEqual({
      primary: "as The Narrator",
      secondary: "Fight Club (1999)",
    })
  })

  it("uses actor known-for credits instead of a Face-Off placeholder", async () => {
    getShareMock.mockResolvedValue({
      publicId: "share-actors",
      mode: "actor",
      available: true,
      left: {
        id: "actor-left",
        type: "actor",
        name: "Helena Bonham Carter",
        imageUrl: null,
        subtitle: "Known for Fight Club",
        filmTitle: null,
        year: null,
        character: null,
        href: null,
      },
      right: {
        id: "actor-right",
        type: "actor",
        name: "Daniel Day-Lewis",
        imageUrl: null,
        subtitle: "Known for There Will Be Blood",
        filmTitle: null,
        year: null,
        character: null,
        href: null,
      },
    })
    entityFindMany.mockResolvedValue([
      {
        id: "actor-left",
        subtitle: "Known for Fight Club",
        metadata: {},
        actor: { knownFor: "Fight Club" },
        performance: null,
      },
      {
        id: "actor-right",
        subtitle: "Known for There Will Be Blood",
        metadata: {},
        actor: { knownFor: "There Will Be Blood" },
        performance: null,
      },
    ])

    const model = await loadFaceOffCardModel({ shareId: "share-actors" })
    expect(faceOffSideLines(model!.left)).toEqual({ primary: "Fight Club", secondary: "" })
    expect(faceOffSideLines(model!.right).primary).toBe("There Will Be Blood")
    expect(faceOffSideLines(model!.left).primary).not.toBe("Face-Off")
  })
})
