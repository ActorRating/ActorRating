"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Pencil, Search, Star } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { SignedInLayout } from "@/components/layout";
import { MemberHeader } from "@/components/cinema/MemberHeader";
import { FixedFillImage } from "@/components/media/FixedFillImage";
import { getActorUrl, getRateUrl } from "@/lib/slugHelper";
import { ratingOutOfTen } from "@/lib/rating-display";
import { homePerformances } from "@/lib/home-featured-performance";
import type { DashboardActor, DashboardRating } from "@/lib/dashboardData";
import { isFaceOffUiEnabled } from "@/lib/faceoff/constants";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const roles = homePerformances([]);
function Thumbnail({ source, name }: { source?: string | null; name: string }) {
  return (
    <span className="ar-mini-art" aria-hidden>
      {name[0]}
      {source && (
        <FixedFillImage
          src={source}
          alt=""
          width={68}
          height={90}
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}

export default function DashboardClient({
  initialRatings: ratings,
  initialPopularActors: actors,
}: {
  initialRatings: DashboardRating[];
  initialPopularActors: DashboardActor[];
}) {
  const { user } = useSession();
  const [sort, setSort] = useState("newest");
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(6);
  const first = user?.name?.trim().split(/\s+/)[0];
  const term = filter.trim().toLowerCase();
  const matches = ratings.filter((r) =>
    [r.actor.name, r.movie.title, String(r.movie.year)].some((t) =>
      t.toLowerCase().includes(term),
    ),
  );
  if (sort !== "newest")
    matches.sort(
      (a, b) =>
        (ratingOutOfTen(b) - ratingOutOfTen(a)) * (sort === "high" ? 1 : -1),
    );
  const films = new Set(ratings.map((r) => r.movieId)).size;
  const suggested = roles
    .filter(
      (role) =>
        !ratings.some(
          (r) =>
            r.actor.name === role.actor &&
            r.movie.title === role.movie &&
            r.movie.year === role.year,
        ),
    )
    .slice(0, 4);
  return (
    <SignedInLayout>
      <div className="ar-member">
        <MemberHeader
          page="Dashboard"
          title={first ? `Welcome, ${first}` : "Welcome back"}
        >
          <Link className="ar-gold" href="/search">
            <Search size={18} />
            Find a performance
          </Link>
          {isFaceOffUiEnabled() && (
            <Link href="/faceoff" className="ar-outline">
              Play Face-Off <ArrowUpRight size={16} />
            </Link>
          )}
        </MemberHeader>

        {ratings.length > 0 && (
          <section className="ar-member-section">
            <div className="ar-library-head">
              <div>
                <h2>Recent ratings</h2>
                <p>
                  {ratings.length === 50
                    ? "Last 50 ratings"
                    : ratings.length +
                      (ratings.length === 1 ? " rating" : " ratings")}{" "}
                  ·{" "}
                  {(
                    ratings.reduce((sum, r) => sum + ratingOutOfTen(r), 0) /
                    ratings.length
                  ).toFixed(1)}{" "}
                  average · {films} {films === 1 ? "film" : "films"}
                </p>
              </div>
              <div className="ar-library-tools">
                <label>
                  <Search size={17} />
                  <input
                    type="search"
                    aria-label="Filter recent ratings"
                    placeholder="Actor, film or year"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setLimit(6);
                    }}
                  />
                </label>
                <select
                  aria-label="Sort ratings"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setLimit(6);
                  }}
                >
                  <option value="newest">Latest first</option>
                  <option value="high">Highest first</option>
                  <option value="low">Lowest first</option>
                </select>
              </div>
            </div>
            <ul className="ar-rating-list">
              {matches.slice(0, limit).map((r) => (
                <li key={r.id}>
                  <Link
                    className="ar-rating-title"
                    href={getRateUrl(r.actor, r.movie)}
                  >
                    <Thumbnail
                      source={r.actor.imageUrl || r.movie.posterUrl}
                      name={r.actor.name}
                    />
                    <span>
                      <strong>{r.actor.name}</strong>
                      <small>
                        {r.movie.title} · {r.movie.year}
                      </small>
                    </span>
                  </Link>
                  <time dateTime={r.createdAt}>
                    {dateFormat.format(new Date(r.createdAt))}
                  </time>
                  <span className="ar-my-score">
                    <Star size={15} fill="currentColor" />
                    {ratingOutOfTen(r).toFixed(1)}
                  </span>
                  <Link
                    className="ar-edit-score"
                    aria-label={`Edit ${r.actor.name} in ${r.movie.title}`}
                    href={`/rate?actor=${r.actorId}&movie=${r.movieId}&rating=${r.id}`}
                  >
                    <Pencil size={15} />
                    <span>Edit</span>
                  </Link>
                  {r.comment && (
                    <details>
                      <summary>My review</summary>
                      <p>{r.comment}</p>
                    </details>
                  )}
                </li>
              ))}
            </ul>
            {!matches.length && (
              <div className="ar-actions" role="status">
                No recent ratings match your filter.
                <button className="ar-outline" onClick={() => setFilter("")}>
                  Clear filter
                </button>
              </div>
            )}
            {limit < matches.length && (
              <button
                type="button"
                className="ar-outline mt-5"
                onClick={() => setLimit((n) => n + 6)}
              >
                Show more ({matches.length - limit})
              </button>
            )}
          </section>
        )}
        {suggested.length > 0 && (
          <section className="ar-member-section">
            <div className="ar-heading">
              <h2>{ratings.length ? "Rate next" : "Your first rating"}</h2>
              <Link href="/discover">
                Explore <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="ar-role-grid">
              {suggested.map((r) => (
                <Link href={r.href} key={r.href}>
                  <FixedFillImage
                    src={`/cinema/${r.image}.webp`}
                    alt=""
                    width={400}
                    height={260}
                    className="object-cover"
                  />
                  <span>
                    <strong>{r.actor}</strong>
                    <small>{r.movie}</small>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
        {actors.length > 0 && (
          <section className="ar-member-section">
            <div className="ar-heading">
              <h2>Popular actors</h2>
              <Link href="/discover">
                Explore <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="ar-member-actors">
              {actors.map((a) => (
                <Link href={getActorUrl(a)} key={a.id}>
                  <Thumbnail source={a.imageUrl} name={a.name} />
                  {a.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </SignedInLayout>
  );
}
