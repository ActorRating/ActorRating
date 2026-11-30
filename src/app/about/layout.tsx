import { Metadata } from "next";
import { pageSocial } from "@/lib/seo/social";

const TITLE = "What Is ActorRating? — How Acting Performances Are Rated";
const DESCRIPTION = "ActorRating: 570K+ performances, 208K+ actors. Quick single-slider or 5-criteria ratings. Here's how it works.";
const URL = "https://actorrating.com/about";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: "index, follow",
  alternates: {
    canonical: URL,
  },
  ...pageSocial({ title: TITLE, description: DESCRIPTION, url: URL }),
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
