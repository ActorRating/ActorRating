import React from "react"
import { renderToString } from "react-dom/server"
import RatePageClient from "../RatePageClient"

jest.mock("next/navigation", () => ({
  useParams: () => ({ movieSlug: "oppenheimer-2023", actorSlug: "cillian-murphy" }),
  useRouter: () => ({ push: jest.fn() }),
}))

jest.mock("@/components/providers/SessionProvider", () => ({
  useSession: () => ({ user: null, loading: false }),
}))

jest.mock("@/hooks/useTurnstileToken", () => ({
  useTurnstileToken: () => ({ getTurnstileToken: async () => "token" }),
}))

jest.mock("@/hooks/useGuestRatings", () => ({
  useGuestRatings: () => ({ count: 0, addRating: jest.fn() }),
}))

jest.mock("@/components/layout/RatePageLayout", () => ({
  RatePageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

jest.mock("@/components/seo/PerformanceSEOContent", () => ({
  PerformanceSEOContent: () => <div>seo</div>,
}))

jest.mock("@/components/rating/PerformanceRatingClientWrapper", () => ({
  PerformanceRatingClientWrapper: () => <div>rating form</div>,
}))

jest.mock("@/components/auth/SignUpToSaveModal", () => ({
  SignUpToSaveModal: () => null,
}))

jest.mock("@/lib/analytics", () => ({
  trackPerformanceViewed: jest.fn(),
}))

describe("RatePageClient", () => {
  it("server-renders a resolved performance without crashing", () => {
    const html = renderToString(
      <RatePageClient
        initialMovie={{
          id: "m1",
          title: "Oppenheimer",
          year: 2023,
          director: "Christopher Nolan",
          slug: "oppenheimer-2023",
          createdAt: "2024-01-01T00:00:00.000Z",
          updatedAt: "2024-01-01T00:00:00.000Z",
        }}
        initialActor={{
          id: "a1",
          name: "Cillian Murphy",
          slug: "cillian-murphy",
          createdAt: "2024-01-01T00:00:00.000Z",
          updatedAt: "2024-01-01T00:00:00.000Z",
        }}
      />,
    )

    expect(html).toContain("rating form")
  })
})
