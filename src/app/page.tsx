export const revalidate = 60;

// src/app/page.tsx (Server Component)
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { LandingLayout } from "@/components/layout";
import HomePageClient from "@/components/HomePageClient";
import HomeSeoLinkSections from "@/components/HomeSeoLinkSections";
import { HomeTopRatedLinksSection } from "@/components/TopRatedPerformancesSection";
import { HomeEditorialRails } from "@/components/editorial/HomeEditorialRails";
import { getPerformancesByLookup } from "@/lib/performances-by-lookup";
import { buildFixedLandingHero, fixedLandingHeroLookupTarget, HOME_PRIMARY_RATE_HREF } from "@/lib/home-featured-performance";
import { resolvePerformanceOfTheWeek } from "@/lib/performance-of-the-week/resolve";
import type { PerformanceOfTheWeekPayload } from "@/lib/performance-of-the-week/types";
import { loadLandingRails } from "@/lib/landing-daily-rails";
import {
  loadAllNewsAsync,
  loadAllStoriesAsync,
} from "@/lib/editorial/load-editorial";
import { withEditorialCovers } from "@/lib/editorial/enrich-covers";
import { auth } from "@/auth";
import { isFaceOffEnabled } from "@/lib/faceoff/constants";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_URL,
  SITE_URL,
  TWITTER_CREATOR,
} from "@/lib/seo/social";
import { buildOrganizationJsonLd } from "@/lib/seo/organization-jsonld";
import {
  formatCatalogSizePhrase,
  getCatalogSizeStats,
} from "@/lib/seo/catalog-size";

// --- SEO Metadata ---
export const metadata: Metadata = {
  title: { absolute: "ActorRating — Actor Ratings for Acting Performances" },
  description:
    "Rate acting performances and see community actor ratings. Quick single-slider or five craft criteria — separate the performance from the film.",
  keywords: [
    "actor rating", "actor ratings", "acting performance", "movie ratings", "community-driven ratings",
    "Oscar-inspired criteria", "film performance analysis", "rate actors", "cinema", "quick rate"
  ],
  openGraph: {
    title: "ActorRating — Actor Ratings for Acting Performances",
    description:
      "Rate acting performances and see community actor ratings. Quick single-slider or five craft criteria.",
    url: "https://actorrating.com",
    siteName: "ActorRating",
    images: [DEFAULT_OG_IMAGE],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ActorRating — Actor Ratings for Acting Performances",
    description:
      "Rate acting performances and see community actor ratings. Quick single-slider or five craft criteria.",
    images: [DEFAULT_OG_IMAGE_URL],
    creator: TWITTER_CREATOR,
  },
  alternates: {
    canonical: "https://actorrating.com",
  },
};

export default async function Home() {
  const session = await auth()
  if (session?.user?.email) {
    redirect("/dashboard")
  }

  let initialPopular: Awaited<ReturnType<typeof loadLandingRails>>["popular"] = [];
  let initialLegendary: Awaited<ReturnType<typeof loadLandingRails>>["legendary"] = [];
  let initialRecent: Awaited<ReturnType<typeof loadLandingRails>>["recent"] = [];
  let featuredHero = buildFixedLandingHero(null);
  let weeklyFeatured: PerformanceOfTheWeekPayload | null = null;
  try {
    const [heroRows, potw, rails] = await Promise.all([
      getPerformancesByLookup([fixedLandingHeroLookupTarget()]),
      resolvePerformanceOfTheWeek(),
      loadLandingRails(),
    ]);
    initialPopular = rails.popular;
    initialLegendary = rails.legendary;
    initialRecent = rails.recent;
    featuredHero = buildFixedLandingHero(heroRows[0] ?? null);
    weeklyFeatured = potw;
  } catch {
    /* DB/API unavailable during build or deploy — client still fetches */
  }
  const primaryRateHref = HOME_PRIMARY_RATE_HREF;
  const [allStories, allNews] = await Promise.all([
    loadAllStoriesAsync(),
    loadAllNewsAsync(),
  ]);
  const [recentStories, recentNews] = await Promise.all([
    withEditorialCovers(allStories.slice(0, 7)),
    withEditorialCovers(allNews.slice(0, 5)),
  ]);
  // Publisher entity (brand/knowledge-panel signal). Email-only contactPoint;
  // no invented postal address / phone / legalName.
  const organizationSchema = buildOrganizationJsonLd(SITE_URL);

  let websiteDescription =
    "Community-driven platform for rating acting performances. Quick single-slider or 5-criteria ratings.";
  let catalogPhrase =
    "a large catalog of acting performances and actors, with a smaller set of community-rated performances";
  try {
    catalogPhrase = formatCatalogSizePhrase(await getCatalogSizeStats());
    websiteDescription = `${catalogPhrase}. Quick single-slider or 5-criteria ratings.`;
  } catch {
    /* soft fallback when DB is unavailable */
  }

  // JSON-LD structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    publisher: { "@id": `${SITE_URL}/#organization` },
    name: "ActorRating",
    url: "https://actorrating.com",
    description: websiteDescription,
  };

  // FAQ Schema for AI Q&A optimization — keep FAQPage nodes; qualify catalog size.
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What is ActorRating?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `ActorRating is a community-driven platform to rate and analyze acting performances (${catalogPhrase}). Rate with a quick single slider or across five Oscar-inspired criteria: Emotional Impact, Character Depth, Technical Skill, Screen Presence, and Originality.`
        }
      },
      {
        "@type": "Question",
        name: "How does ActorRating work?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Users select an actor's performance in a film, then rate it with a quick single-slider score or across five criteria: Emotional Impact, Character Depth, Technical Skill, Screen Presence, and Originality. Scores are aggregated for comprehensive performance ratings."
        }
      },
      {
        "@type": "Question",
        name: "What makes ActorRating different from other rating platforms?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Unlike platforms like IMDB or Rotten Tomatoes that rate entire films, ActorRating focuses exclusively on individual acting performances. This allows for nuanced evaluation of an actor's work, separating great performances from mediocre films and vice versa."
        }
      },
      {
        "@type": "Question",
        name: "Who can rate performances on ActorRating?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Anyone can create a free account and start rating performances. Our community-driven approach ensures diverse perspectives while maintaining quality through standardized criteria."
        }
      }
    ]
  };

  // HowTo Schema — keep HowTo nodes; no unqualified catalog-size boasts.
  const howToSchema = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Rate Acting Performances on ActorRating",
    description: "Step-by-step guide to rating an actor's performance: quick single slider or 5 Oscar-inspired criteria",
    step: [
      {
        "@type": "HowToStep",
        name: "Select an Actor's Performance",
        text: `Choose an actor and a specific film role from the ActorRating catalog (${catalogPhrase}) to rate`,
        position: 1
      },
      {
        "@type": "HowToStep",
        name: "Rate: Quick or 5 Criteria",
        text: "Use the quick single-slider score or evaluate across: Emotional Impact, Character Depth, Technical Skill, Screen Presence, and Originality",
        position: 2
      },
      {
        "@type": "HowToStep",
        name: "View Aggregated Scores",
        text: "See how your rating compares with the community and view comprehensive performance analytics",
        position: 3
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }}
      />
      <LandingLayout primaryRateHref={primaryRateHref}>
        <HomePageClient
          initialPopular={initialPopular}
          initialLegendary={initialLegendary}
          initialRecent={initialRecent}
          featuredHero={featuredHero}
          weeklyFeatured={weeklyFeatured}
          faceoffEnabled={isFaceOffEnabled()}
        />
        <HomeEditorialRails stories={recentStories} news={recentNews} />
        <HomeTopRatedLinksSection />
        <HomeSeoLinkSections />
      </LandingLayout>
    </>
  );
}