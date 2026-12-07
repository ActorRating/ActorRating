/**
 * @jest-environment node
 */

import {
  ORGANIZATION_CONTACT_EMAIL,
  ORGANIZATION_DESCRIPTION,
  buildOrganizationJsonLd,
} from "@/lib/seo/organization-jsonld"

describe("buildOrganizationJsonLd", () => {
  it("includes description and email-only contactPoint", () => {
    const jsonLd = buildOrganizationJsonLd("https://actorrating.com")
    expect(jsonLd["@type"]).toBe("Organization")
    expect(jsonLd.name).toBe("ActorRating")
    expect(jsonLd.url).toBe("https://actorrating.com")
    expect(jsonLd.description).toBe(ORGANIZATION_DESCRIPTION)
    expect(jsonLd.description.length).toBeGreaterThan(40)
    expect(jsonLd.contactPoint).toEqual({
      "@type": "ContactPoint",
      email: ORGANIZATION_CONTACT_EMAIL,
      contactType: "customer support",
      url: "https://actorrating.com/contact",
    })
    expect(jsonLd.logo).toEqual({
      "@type": "ImageObject",
      url: "https://actorrating.com/logos/android-chrome-512x512.png",
      width: 512,
      height: 512,
    })
  })

  it("does not invent address, telephone, or legalName", () => {
    const jsonLd = buildOrganizationJsonLd("https://actorrating.com") as Record<
      string,
      unknown
    >
    expect(jsonLd.address).toBeUndefined()
    expect(jsonLd.telephone).toBeUndefined()
    expect(jsonLd.legalName).toBeUndefined()
    expect(jsonLd.contactPoint).not.toHaveProperty("telephone")
    expect(jsonLd.contactPoint).not.toHaveProperty("address")
  })
})
