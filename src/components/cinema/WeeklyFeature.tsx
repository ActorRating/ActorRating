import Link from "next/link";
import { Star, Award, ArrowUpRight } from "lucide-react";
import { FixedFillImage } from "@/components/media/FixedFillImage";
import { upgradeActorImageRes } from "@/lib/tmdb";
import {
  PERFORMANCE_OF_THE_WEEK_PATH,
  PERFORMANCE_OF_THE_WEEK_TITLE,
} from "@/lib/performance-of-the-week/constants";
import type { PerformanceOfTheWeekPayload } from "@/lib/performance-of-the-week/types";
import { resolveCharacterDisplay } from "@/lib/character";
import { getActorUrl } from "@/lib/slugHelper";
export function WeeklyFeature({
  featured,
  standalone = false,
}: {
  standalone?: boolean;
  featured: PerformanceOfTheWeekPayload;
}) {
  const {
    actorName,
    movieTitle,
    movieYear,
    character,
    avgScore10,
    ratingCount,
    rateHref,
  } = featured;
  const role = resolveCharacterDisplay({ character });
  const poster = featured.moviePosterUrl;
  const profile = getActorUrl({
    id: featured.actorId,
    slug: featured.actorSlug,
    name: actorName,
  });
  const face = upgradeActorImageRes(featured.actorImageUrl);
  const image = face || poster;
  return (
    <section className="ar-week ar-block">
      {image && (
        <div className="ar-week-light">
          <FixedFillImage src={image} alt="" width={340} height={510} />
        </div>
      )}
      <div className="ar-week-copy">
        <p className="ar-label">
          <Award size={19} />
          {PERFORMANCE_OF_THE_WEEK_TITLE}
        </p>
        {standalone ? (
          <h1>{actorName}</h1>
        ) : (
          <h2>
            <Link href={PERFORMANCE_OF_THE_WEEK_PATH}>{actorName}</Link>
          </h2>
        )}
        <p>
          {role && role !== "Unknown" && (
            <>
              as <strong>{role}</strong> in{" "}
            </>
          )}
          <strong>{movieTitle}</strong>
          {movieYear ? ` · ${movieYear}` : ""}
        </p>
        {avgScore10 != null && ratingCount > 0 && (
          <div className="ar-week-score">
            <Star size={17} fill="currentColor" />
            <b>{Number(avgScore10).toFixed(1)}</b>
            <span>/ 10</span>
            <span>·</span>
            {ratingCount} community rating{ratingCount !== 1 && "s"}
          </div>
        )}
        <div className="ar-actions">
          <Link href={rateHref} prefetch={false} className="ar-gold">
            Rate this performance <ArrowUpRight size={18} />
          </Link>
          <Link
            href={standalone ? profile : PERFORMANCE_OF_THE_WEEK_PATH}
            className="ar-outline"
          >
            {standalone ? "Actor profile" : "View feature"}
          </Link>
        </div>
      </div>
      {image && (
        <Link
          href={standalone ? profile : PERFORMANCE_OF_THE_WEEK_PATH}
          aria-label={`View ${actorName} in ${movieTitle}`}
          className="ar-week-art"
        >
          {face && poster && face !== poster && (
            <span>
              <FixedFillImage src={poster} alt="" width={230} height={345} />
            </span>
          )}
          <span>
            <FixedFillImage src={image} alt="" width={250} height={375} />
          </span>
        </Link>
      )}
    </section>
  );
}
