import type { Metadata } from "next";
import Link from "next/link";
import { WeeklyFeature } from "@/components/cinema/WeeklyFeature";

import { LandingLayout } from "@/components/layout";
import {
  PERFORMANCE_OF_THE_WEEK_PATH,
  PERFORMANCE_OF_THE_WEEK_TITLE,
} from "@/lib/performance-of-the-week/constants";
import { resolvePerformanceOfTheWeek } from "@/lib/performance-of-the-week/resolve";
import type { PerformanceOfTheWeekPayload } from "@/lib/performance-of-the-week/types";
import { resolveCharacterDisplay } from "@/lib/character";
import { getMovieUrl } from "@/lib/slugHelper";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_URL,
  SITE_URL,
  TWITTER_CREATOR,
  pageSocial,
} from "@/lib/seo/social";

export const revalidate = 300;

function buildDescription(p: PerformanceOfTheWeekPayload): string {
  const character = resolveCharacterDisplay({ character: p.character });
  const roleBit =
    character !== "Unknown" ? ` as ${character}` : ` in ${p.movieTitle}`;
  const scoreBit =
    p.avgScore10 != null && p.ratingCount > 0
      ? ` Community score ${p.avgScore10}/10 from ${p.ratingCount} rating${p.ratingCount === 1 ? "" : "s"}.`
      : " Rate this performance and see how it stacks up.";
  return `${p.actorName}${roleBit} (${p.movieTitle}, ${p.movieYear}) is this week's featured performance on ActorRating.${scoreBit}`;
}

export async function generateMetadata(): Promise<Metadata> {
  let payload: PerformanceOfTheWeekPayload | null = null;
  try {
    payload = await resolvePerformanceOfTheWeek();
  } catch {
    payload = null;
  }

  const title = payload
    ? `${PERFORMANCE_OF_THE_WEEK_TITLE}: ${payload.actorName} in ${payload.movieTitle}`
    : PERFORMANCE_OF_THE_WEEK_TITLE;
  const description = payload
    ? buildDescription(payload)
    : "Each week ActorRating highlights one acting performance to rate — Mon–Sun, Europe/Istanbul.";
  const url = `${SITE_URL}${PERFORMANCE_OF_THE_WEEK_PATH}`;
  const poster =
    payload?.moviePosterUrl?.replace(/\/t\/p\/w\d+\//, "/t/p/w780/") ?? null;

  const social = pageSocial({ title, description, url });
  if (poster && social.openGraph) {
    social.openGraph = {
      ...social.openGraph,
      images: [{ url: poster, width: 780, height: 1170, alt: title }],
    };
  }
  if (poster && social.twitter) {
    social.twitter = {
      ...social.twitter,
      images: [poster],
    };
  }

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: social.openGraph ?? {
      title,
      description,
      url,
      siteName: "ActorRating",
      images: [DEFAULT_OG_IMAGE],
      locale: "en_US",
      type: "website",
    },
    twitter: social.twitter ?? {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE_URL],
      creator: TWITTER_CREATOR,
    },
  };
}

export default async function PerformanceOfTheWeekPage() {
  let payload: PerformanceOfTheWeekPayload;
  try {
    payload = await resolvePerformanceOfTheWeek();
  } catch {
    payload = await resolvePerformanceOfTheWeek(new Date(0));
  }

  const character = resolveCharacterDisplay({ character: payload.character });
  const movieHref =
    payload.movieSlug || payload.movieId
      ? getMovieUrl({
          id: payload.movieId,
          title: payload.movieTitle,
          year: payload.movieYear,
          slug: payload.movieSlug,
        })
      : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: PERFORMANCE_OF_THE_WEEK_TITLE,
    description: buildDescription(payload),
    url: `${SITE_URL}${PERFORMANCE_OF_THE_WEEK_PATH}`,
    about: {
      "@type": "PerformanceRole",
      characterName: character !== "Unknown" ? character : undefined,
      actor: {
        "@type": "Person",
        name: payload.actorName,
      },
      workPresented: {
        "@type": "Movie",
        name: payload.movieTitle,
        dateCreated: String(payload.movieYear),
      },
    },
  };

  return (
    <LandingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="ar-week-page">
        <WeeklyFeature featured={payload} standalone />
        <div className="ar-block ar-heading">
          <h2>Keep exploring</h2>
          <div className="ar-actions">
            {movieHref && (
              <Link href={movieHref} className="ar-outline">
                Explore {payload.movieTitle}
              </Link>
            )}
            <Link href="/discover" className="ar-outline">
              Discover performances
            </Link>
            <Link href="/leaderboard" className="ar-outline">
              Leaderboard
            </Link>
          </div>
        </div>
      </div>
    </LandingLayout>
  );
}
