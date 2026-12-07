/**
 * Homepage Organization JSON-LD.
 * Email-only contactPoint — no invented postal address, phone, or legal entity.
 */

import { SITE_URL } from "@/lib/seo/social"

export const ORGANIZATION_CONTACT_EMAIL = "contact@actorrating.com"

export const ORGANIZATION_DESCRIPTION =
  "ActorRating is a community platform for rating individual acting performances with craft criteria, separate from overall film quality. Public community scores use signed-in ratings only."

export function buildOrganizationJsonLd(baseUrl: string = SITE_URL) {
  const base = baseUrl.replace(/\/$/, "")
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${base}/#organization`,
    name: "ActorRating",
    url: base,
    description: ORGANIZATION_DESCRIPTION,
    logo: {
      "@type": "ImageObject",
      url: `${base}/logos/android-chrome-512x512.png`,
      width: 512,
      height: 512,
    },
    // Profiles confirmed in the codebase footer / social links (X handle).
    sameAs: ["https://x.com/ActorRating"],
    contactPoint: {
      "@type": "ContactPoint",
      email: ORGANIZATION_CONTACT_EMAIL,
      contactType: "customer support",
      url: `${base}/contact`,
    },
    // Intentionally no `address` / telephone / legalName — not published for schema.
  }
}
