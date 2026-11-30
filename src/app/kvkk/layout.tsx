import type { Metadata } from "next"
import { pageSocial } from "@/lib/seo/social"

const TITLE = "KVKK Aydınlatma Metni";
const DESCRIPTION = "ActorRating KVKK kişisel verilerin korunması kanunu kapsamında aydınlatma metni.";
const URL = "https://actorrating.com/kvkk";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  alternates: {
    canonical: URL,
  },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
}

export default function KvkkLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
