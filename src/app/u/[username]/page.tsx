import { TWITTER_CREATOR } from "@/lib/seo/social";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { HomeLayout } from "@/components/layout/HomeLayout";
import { Badge } from "@/components/badges/Badge";
import { getLevelBadge } from "@/lib/badges";
import { ratingOutOfTen } from "@/lib/rating-display";
import "@/components/cinema/member.css";
import { getActorUrl, getMovieUrl, getRateUrl } from "@/lib/slugHelper";
import { normalizeUsername } from "@/lib/validation/username";
import CopyProfileLinkButton from "./CopyProfileLinkButton";

export const revalidate = 300;

type Props = { params: Promise<{ username: string }> };

async function getPublicUser(usernameParam: string) {
  const username = normalizeUsername(usernameParam);
  if (!username) return null;

  return prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      name: true,
      createdAt: true,
      _count: {
        select: {
          ratings: true,
          performances: true,
        },
      },
    },
  });
}

async function getPublicProfileData(userId: string) {
  const [topActorsRaw, topMoviesRaw, recentRatings] = await Promise.all([
    prisma.rating.groupBy({
      by: ["actorId"],
      where: { userId },
      _avg: { weightedScore: true },
      _count: { actorId: true },
      orderBy: { _avg: { weightedScore: "desc" } },
      take: 5,
    }),
    prisma.rating.groupBy({
      by: ["movieId"],
      where: { userId },
      _avg: { weightedScore: true },
      _count: { movieId: true },
      orderBy: { _avg: { weightedScore: "desc" } },
      take: 5,
    }),
    prisma.rating.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        actor: { select: { id: true, name: true, slug: true } },
        movie: { select: { id: true, title: true, year: true, slug: true } },
      },
    }),
  ]);

  const actorIds = topActorsRaw.map((x) => x.actorId);
  const movieIds = topMoviesRaw.map((x) => x.movieId);
  const [actorRows, movieRows] = await Promise.all([
    prisma.actor.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, name: true, slug: true },
    }),
    prisma.movie.findMany({
      where: { id: { in: movieIds } },
      select: { id: true, title: true, year: true, slug: true },
    }),
  ]);

  const actorById = new Map(actorRows.map((a) => [a.id, a]));
  const movieById = new Map(movieRows.map((m) => [m.id, m]));

  const topActors = topActorsRaw
    .map((x) => {
      const actor = actorById.get(x.actorId);
      if (!actor) return null;
      return {
        actor,
        avgScore: x._avg.weightedScore,
        ratingCount: x._count.actorId,
      };
    })
    .filter((x) => x !== null);

  const topMovies = topMoviesRaw
    .map((x) => {
      const movie = movieById.get(x.movieId);
      if (!movie) return null;
      return {
        movie,
        avgScore: x._avg.weightedScore,
        ratingCount: x._count.movieId,
      };
    })
    .filter((x) => x !== null);

  return { topActors, topMovies, recentRatings };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const user = await getPublicUser(username);
  if (!user) {
    return {
      title: "User Profile",
      description: "Public ActorRating profile.",
      robots: { index: false, follow: false },
    };
  }

  const base =
    process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
    "https://actorrating.com";
  const profileUrl = `${base}/u/${user.username}`;
  const displayName = user.name || `@${user.username}`;
  const description = `${displayName}'s public ActorRating profile. Explore ratings and activity.`;

  return {
    title: displayName,
    description,
    // Thin public profiles — followable but not SEO targets.
    robots: { index: false, follow: true },
    alternates: { canonical: profileUrl },
    openGraph: {
      type: "profile",
      url: profileUrl,
      title: `${displayName} | ActorRating`,
      description,
    },
    twitter: {
      card: "summary",
      creator: TWITTER_CREATOR,
      title: `${displayName} | ActorRating`,
      description,
    },
  };
}

export default async function UserProfilePage({ params }: Props) {
  const { username } = await params;
  const user = await getPublicUser(username);
  if (!user) notFound();
  const { topActors, topMovies, recentRatings } = await getPublicProfileData(
    user.id,
  );

  const displayName = user.name || `@${user.username}`;
  const base =
    process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
    "https://actorrating.com";
  const profileUrl = `${base}/u/${user.username}`;

  const level = getLevelBadge(user._count.ratings);
  const lists = [
    {
      title: "Top actors",
      rows: topActors.map(({ actor, avgScore, ratingCount }) => ({
        label: actor.name,
        href: getActorUrl(actor),
        avgScore,
        ratingCount,
      })),
    },
    {
      title: "Top films",
      rows: topMovies.map(({ movie, avgScore, ratingCount }) => ({
        label: movie.title,
        href: getMovieUrl(movie),
        avgScore,
        ratingCount,
      })),
    },
  ];
  return (
    <HomeLayout>
      <div className="ar-member">
        <header className="ar-member-head">
          <div>
            <p className="ar-label">
              @{user.username} · Joined {user.createdAt.getUTCFullYear()}
            </p>
            <h1>{displayName}</h1>
            <div className="ar-actions">
              {level && <Badge badge={level} />}
              <CopyProfileLinkButton profileUrl={profileUrl} />
            </div>
          </div>
          <div className="ar-public-counts">
            <div>
              <strong>{user._count.ratings}</strong>Ratings
            </div>
            <div>
              <strong>{user._count.performances}</strong>Performances added
            </div>
          </div>
        </header>
        <div className="ar-top-pairs">
          {lists.map(({ title, rows }) => (
            <section key={title}>
              <h2>{title}</h2>
              {rows.length ? (
                <ol>
                  {rows.map(({ label, href, avgScore, ratingCount }, index) => (
                    <li key={href}>
                      <Link href={href}>
                        <span>0{index + 1}</span>
                        <strong>{label}</strong>
                        <small>
                          {ratingCount}{" "}
                          {ratingCount === 1 ? "rating" : "ratings"}
                        </small>
                        <b>
                          {avgScore === null ? "—" : (avgScore / 10).toFixed(1)}
                        </b>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>No scores yet.</p>
              )}
            </section>
          ))}
        </div>
        <section className="ar-member-section">
          <h2>Recent ratings</h2>
          {recentRatings.length ? (
            <ul className="ar-rating-list">
              {recentRatings.map((r) => (
                <li key={r.id}>
                  <Link
                    className="ar-rating-title"
                    href={getRateUrl(r.actor, r.movie)}
                  >
                    <span>
                      <strong>{r.actor.name}</strong>
                      <small>
                        {r.movie.title} · {r.movie.year}
                      </small>
                    </span>
                  </Link>
                  <time dateTime={r.createdAt.toISOString()}>
                    {r.createdAt.toLocaleDateString("en-US", {
                      dateStyle: "medium",
                      timeZone: "UTC",
                    })}
                  </time>
                  <span className="ar-my-score">
                    {ratingOutOfTen(r).toFixed(1)} / 10
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No ratings yet.</p>
          )}
        </section>
      </div>
    </HomeLayout>
  );
}
