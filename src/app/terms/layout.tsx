import type { Metadata } from "next"
import { pageSocial } from "@/lib/seo/social"

const TITLE = "Terms of Service";
const DESCRIPTION = "Read the ActorRating terms of service. Understand the rules and guidelines for using our acting performance rating platform.";
const URL = "https://actorrating.com/terms";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  alternates: {
    canonical: URL,
  },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
}

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
