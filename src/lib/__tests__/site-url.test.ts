/**
 * @jest-environment node
 */

import { getPublicSiteOrigin, publicSiteUrl } from "@/lib/site-url"

describe("getPublicSiteOrigin / publicSiteUrl", () => {
  const envKeys = [
    "NEXT_PUBLIC_BASE_URL",
    "NEXT_PUBLIC_SITE_URL",
    "AUTH_URL",
    "NEXTAUTH_URL",
  ] as const
  const original: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of envKeys) {
      original[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of envKeys) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  })

  it("falls back to https://actorrating.com when no env is set", () => {
    expect(getPublicSiteOrigin()).toBe("https://actorrating.com")
    expect(publicSiteUrl("/").toString()).toBe("https://actorrating.com/")
  })

  it("prefers NEXT_PUBLIC_BASE_URL and strips a trailing slash", () => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://actorrating.com/"
    process.env.NEXTAUTH_URL = "https://ignored.example"
    expect(getPublicSiteOrigin()).toBe("https://actorrating.com")
    expect(publicSiteUrl("/auth/signin").toString()).toBe(
      "https://actorrating.com/auth/signin",
    )
  })

  it("uses NEXTAUTH_URL when public base vars are absent", () => {
    process.env.NEXTAUTH_URL = "https://from-nextauth.example"
    expect(getPublicSiteOrigin()).toBe("https://from-nextauth.example")
  })
})
