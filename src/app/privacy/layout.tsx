import type { Metadata } from "next"
import { pageSocial } from "@/lib/seo/social"

const TITLE = "Privacy Policy";
const DESCRIPTION = "Read the ActorRating privacy policy. Learn how we collect, use, and protect your personal data in compliance with GDPR and KVKK.";
const URL = "https://actorrating.com/privacy";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  alternates: {
    canonical: URL,
  },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
}

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
