// src/components/HomePageClient.tsx
"use client";

/**
 * Cormorant manifesto + guest-first rate CTA over a film still,
 * with a dense poster strip bleeding into the first viewport. No marketing essays.
 */

import { useRouter } from "next/navigation";
import Image from "next/image";
import { useEffect, useState } from "react";
import { FaArrowRight } from "react-icons/fa";
import { BarChart3, Layers, List, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  buildByLookupUrl,
  LEGENDARY_PERFORMANCE_TARGETS,
  POPULAR_RIGHT_NOW_CHARACTER_TARGETS,
  RECENT_FAVORITES_POOL,
  popularRightNowTargets,
  recentFavoritesTargets,
  DAILY_RAIL_COUNT,
} from "@/lib/performances-page-targets";
import type { EnrichedPerformance } from "@/lib/performances-by-lookup";
import { upgradeActorImageRes } from "@/lib/tmdb";
import { getActorUrl } from "@/lib/slugHelper";
import { createActorSlug } from "@/lib/createSlug";
import {
  type FeaturedHeroPayload,
  buildFixedLandingHero,
  fixedLandingHeroLookupTarget,
  HOME_PRIMARY_RATE_HREF,
} from "@/lib/home-featured-performance";
import { trackFaceOff, trackHomeRateClick } from "@/lib/analytics";
import {
  PERFORMANCE_OF_THE_WEEK_PATH,
  PERFORMANCE_OF_THE_WEEK_SECTION_TITLE,
  type PerformanceOfTheWeekPayload,
} from "@/lib/performance-of-the-week";
import { resolveCharacterDisplay } from "@/lib/character";
import { LastRatedStrip } from "@/components/LastRatedStrip";
import { OdysseyForestStill } from "@/components/hero/OdysseyForestStill";
import {
  PosterRail,
  StaticPosterRail,
  upgradePosterThumbRes,
} from "@/components/poster/PosterRails";

const GOLD =
  "linear-gradient(135deg, #FFE55C 0%, #FFD700 40%, #FFA500 85%, #FF8C00 100%)";
const DISPLAY: React.CSSProperties = {
  fontFamily:
    'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif',
};
const HERO_SANS: React.CSSProperties = {
  fontFamily: "var(--font-geist-sans), var(--font-sans), system-ui, sans-serif",
};
/** Cinematic hero manifesto — site display font (Cormorant) */
const HERO_MANIFESTO: React.CSSProperties = {
  fontFamily:
    'var(--font-cormorant-garamond), "Cormorant Garamond", Georgia, serif',
  fontWeight: 600,
  fontSize: "2.25rem",
  lineHeight: 1.33333,
  letterSpacing: "0.01em",
  textAlign: "center",
  textShadow: "none",
  margin: 0,
  WebkitFontSmoothing: "auto",
  MozOsxFontSmoothing: "auto",
};

function upgradePosterBackdropRes(url?: string | null): string | null {
  if (!url) return null;
  // Hero stills: prefer TMDB w1920 (backdrop assets are often 3840-wide)
  return url
    .replace(/\/t\/p\/w\d+\//, "/t/p/w1920/")
    .replace(/\/t\/p\/original\//, "/t/p/w1920/");
}

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduce;
}

const FALLBACK_LEGENDARY = LEGENDARY_PERFORMANCE_TARGETS;
const LANDING_RAILS_MIN = Math.max(6, DAILY_RAIL_COUNT - 2);

// ─── HERO ────────────────────────────────────────────────────────────────────
// Desktop: full-bleed still, manifesto last line on fold bottom, CTA band below.
// Mobile: image fitted at top, centered sans manifesto, CTA directly under it.

const HERO_BACKDROP_FALLBACK = "/hero/odyssey-damon-forest.webp";

function isLocalHeroStill(src: string): boolean {
  return src.startsWith("/hero/");
}

/** Vertical credit on the still, same placement as Letterboxd’s film link. */
function HeroSubjectLink({ name }: { name: string }) {
  const href = getActorUrl({
    id: createActorSlug(name),
    name,
    slug: createActorSlug(name),
  });
  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 z-20 flex w-9 items-center justify-center sm:w-11">
      <Link
        href={href}
        aria-label={name}
        className="pointer-events-auto text-[11px] font-semibold uppercase tracking-[0.28em] text-white/80 transition-colors hover:text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.65)] [writing-mode:vertical-rl] sm:text-xs"
      >
        {name}
      </Link>
    </div>
  );
}

function HeroBackdrop({ src, mobile }: { src: string; mobile?: boolean }) {
  const imgClass = mobile
    ? "object-cover object-center"
    : "hero-still object-cover object-center";
  const localHero = isLocalHeroStill(src);

  return (
    <>
      {localHero ? (
        <OdysseyForestStill imgClassName={imgClass} />
      ) : (
        <Image
          src={src}
          alt=""
          fill
          priority
          quality={85}
          className={imgClass}
          sizes="(max-width: 1023px) 100vw, 2125px"
        />
      )}
      {/* Readability wash — mid-start darkening on desktop + iPad landscape */}
      <div
        className={
          mobile
            ? "hero-backdrop-wash hero-backdrop-wash--stacked absolute inset-0 pointer-events-none"
            : "hero-backdrop-wash hero-backdrop-wash--cinematic absolute inset-0 pointer-events-none"
        }
      />
      {mobile ? null : <div className="hero-wide-fade pointer-events-none absolute inset-0" />}
    </>
  );
}

/** Guest-first: rate before account. Auth stays secondary. */
function HeroPrimaryCta({ faceoffEnabled = false }: { faceoffEnabled?: boolean }) {
  const router = useRouter();
  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full">
        <Link
          href={HOME_PRIMARY_RATE_HREF}
          prefetch={false}
          onMouseEnter={() => router.prefetch(HOME_PRIMARY_RATE_HREF)}
          onClick={() => trackHomeRateClick("hero")}
          className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-md text-black text-sm sm:text-base font-bold tracking-wide transition-transform hover:scale-[1.02] min-h-[44px]"
          style={{ background: GOLD }}
        >
          Rate a Performance
          <FaArrowRight className="w-3.5 h-3.5" />
        </Link>
        {faceoffEnabled ? (
          <Link
            href="/faceoff"
            onClick={() => trackFaceOff("faceoff_homepage_click", { source: "homepage" }, "homepage-cta")}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-md text-sm sm:text-base font-bold tracking-wide text-[#FFE27A] border border-[#FFD700]/80 bg-[#FFD700]/12 shadow-[0_0_28px_rgba(255,184,0,0.16)] hover:bg-[#FFD700]/22 hover:text-[#FFF6D0] transition-colors min-h-[44px]"
          >
            Play Face-Off
            <FaArrowRight className="w-3.5 h-3.5" />
          </Link>
        ) : null}
      </div>
      {faceoffEnabled ? (
        <p className="text-sm text-zinc-500">Two performances. One winner.</p>
      ) : null}
      <Link
        href="/discover"
        className="text-sm text-zinc-300 hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline"
      >
        Browse top-rated performances
      </Link>
      <Link
        href="/auth/register"
        className="text-sm text-zinc-400 hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline"
      >
        Create free account
      </Link>
    </div>
  );
}

function HeroSection({
  featured,
  faceoffEnabled = false,
}: {
  featured: FeaturedHeroPayload
  faceoffEnabled?: boolean
}) {
  const reduceMotion = usePrefersReducedMotion();
  const posterSrc =
    upgradePosterBackdropRes(featured.moviePosterUrl) ??
    featured.moviePosterUrl ??
    HERO_BACKDROP_FALLBACK;

  return (
    <>
      {/*
        The page's single <h1>. The three hero layouts below each show the same
        manifesto as an aria-hidden <p> (only one is displayed per breakpoint), so
        crawlers and screen readers get exactly one heading in every layout.
      */}
      <h1 className="sr-only">
        Actor ratings for performances you&apos;ve seen
      </h1>
      {/*
        Stacked: phone + portrait/square tablets.
        Cinematic (.hero-layout-cinematic): past square into landscape
        (horizontal iPad, desktop) — see globals.css aspect breakpoint.
      */}
      <section className="hero-layout-stacked bg-black">
        <div className="hero-still-stage--stacked relative w-full aspect-[16/10] max-h-[52svh] sm:max-h-[50svh] md:max-h-[48svh] overflow-hidden">
          {posterSrc ? <HeroBackdrop src={posterSrc} mobile /> : null}
        </div>
        {/* -mt pulls wordmark into the still’s bottom fade so it sits higher on phones */}
        <div className="relative z-[1] -mt-14 px-5 pb-8 pt-0 text-center sm:-mt-16 sm:px-8 sm:pt-1 md:-mt-4 md:px-10 md:pb-10 md:pt-3">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-3 flex items-center justify-center gap-0.5 sm:mb-4"
            aria-label="ActorRating"
          >
            <div className="relative w-14 h-14 shrink-0">
              <Image
                src="/logo_navbar.png"
                alt=""
                width={56}
                height={56}
                className="object-contain"
              />
            </div>
            <span
              className="text-3xl font-extrabold text-white tracking-tight"
              style={{ textShadow: "0 1px 8px rgba(0,0,0,0.35), 0 1px 2px rgba(0,0,0,0.25)" }}
            >
              ActorRating
            </span>
          </motion.div>
          <motion.p
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: reduceMotion ? 0 : 0.05 }}
            className="hero-manifesto-stacked text-white"
            style={HERO_MANIFESTO}
          >
            Rate performances you&apos;ve&nbsp;seen.
            <br />
            Save the ones that floored&nbsp;you.
            <br />
            Tell the internet who deserved&nbsp;it.
          </motion.p>
          <div className="mt-6 flex flex-col items-center scroll-mt-28">
            <HeroPrimaryCta faceoffEnabled={faceoffEnabled} />
          </div>
        </div>
      </section>

      {/*
        Cinematic full-bleed (globals.css):
        - Normal desktop: last line on the fold + CTA band below
        - iPad landscape only: lower-third manifesto + CTA + bottom fade
      */}
      <section className="hero-layout-cinematic relative h-[100svh] w-full overflow-clip bg-black flex-col">
        {posterSrc ? (
          <div className="hero-still-stage absolute inset-0" aria-hidden>
            <HeroBackdrop src={posterSrc} />
          </div>
        ) : (
          <div className="absolute inset-0 bg-black" />
        )}
        {/* Dedicated bottom ramp — wash alone was too weak / inconsistent on iPad */}
        <div className="hero-cinematic-bottom-fade pointer-events-none absolute inset-x-0 bottom-0 z-[1]" aria-hidden />
        <HeroSubjectLink name={featured.actorName} />

        <div className="hero-cinematic-tablet relative z-10 flex-1 flex-col items-center justify-end px-8 pb-12 text-center">
          <motion.p
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="hero-manifesto-cinematic text-white"
            style={HERO_MANIFESTO}
          >
            Rate performances you&apos;ve&nbsp;seen.
            <br />
            Save the ones that floored&nbsp;you.
            <br />
            Tell the internet who deserved&nbsp;it.
          </motion.p>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: reduceMotion ? 0 : 0.08 }}
            className="hero-cinematic-tablet-cta mt-6 flex w-full flex-col items-center scroll-mt-28"
          >
            <HeroPrimaryCta faceoffEnabled={faceoffEnabled} />
          </motion.div>
        </div>

        <div className="hero-cinematic-desktop relative z-10 w-full flex-1 flex-col items-center">
          <div className="flex-1 w-full" aria-hidden />
          <motion.p
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="hero-manifesto-cinematic w-full px-8 pb-7 text-center text-white"
            style={HERO_MANIFESTO}
          >
            Rate performances you&apos;ve&nbsp;seen.
            <br />
            Save the ones that floored&nbsp;you.
            <br />
            Tell the internet who deserved&nbsp;it.
          </motion.p>
        </div>
      </section>

      <section className="hero-cta-band relative bg-black px-8 pt-9 pb-11 text-center scroll-mt-28">
        <HeroPrimaryCta faceoffEnabled={faceoffEnabled} />
      </section>
    </>
  );
}

// ─── "LETS YOU" — Letterboxd-style icon cards ────────────────────────────────

const LETS_YOU: {
  title: string;
  body: string;
  icon: LucideIcon;
}[] = [
  {
    title: "Rate any performance",
    body: "One slider — or five Oscar-inspired dimensions.",
    icon: SlidersHorizontal,
  },
  {
    title: "Separate acting from the film",
    body: "Great turns in mediocre movies finally get their due.",
    icon: Layers,
  },
  {
    title: "Compare with the community",
    body: "See how your take stacks up against the average.",
    icon: BarChart3,
  },
  {
    title: "Explore curated lists",
    body: "Iconic and underrated performances, ready to rate.",
    icon: List,
  },
];

function LetsYouSection() {
  return (
    <section className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <h2
        className="text-2xl sm:text-3xl font-bold text-white mb-8 sm:mb-10 text-center"
        style={DISPLAY}
      >
        ActorRating lets you…
      </h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        {LETS_YOU.map(({ title, body, icon: Icon }) => (
          <li
            key={title}
            className="rounded-md border border-white/[0.1] bg-white/[0.04] px-6 py-6 sm:px-7 sm:py-7 text-left"
          >
            <Icon
              className="w-6 h-6 mb-4 text-[#FFD700]"
              strokeWidth={1.75}
              aria-hidden
            />
            <h3
              className="text-lg sm:text-xl font-semibold text-white leading-snug mb-2"
              style={DISPLAY}
            >
              {title}
            </h3>
            <p className="text-[15px] sm:text-base text-zinc-300 leading-relaxed">
              {body}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ClosingStrip() {
  const router = useRouter();
  return (
    <section className="border-t border-white/[0.06] py-14 sm:py-20 text-center px-5">
      <p
        className="text-2xl sm:text-3xl md:text-4xl text-white font-semibold mb-8 max-w-2xl mx-auto leading-snug"
        style={DISPLAY}
      >
        Rate acting. Share your take. Build the performance canon.
      </p>
      <Link
        href={HOME_PRIMARY_RATE_HREF}
        prefetch={false}
        onMouseEnter={() => router.prefetch(HOME_PRIMARY_RATE_HREF)}
        onClick={() => trackHomeRateClick("closing")}
      >
        <span
          className="inline-flex items-center gap-2 px-8 py-3.5 rounded-md text-black font-bold tracking-wide transition-transform hover:scale-[1.02]"
          style={{ background: GOLD }}
        >
          Rate a Performance
          <FaArrowRight className="w-3.5 h-3.5" />
        </span>
      </Link>
      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5">
        <Link
          href="/lists"
          className="text-base sm:text-lg text-zinc-400 hover:text-[#FFD700] transition-colors"
        >
          Or browse curated lists →
        </Link>
        <Link
          href="/auth/register"
          className="text-sm text-zinc-500 hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline"
        >
          Create free account
        </Link>
      </div>
    </section>
  );
}

function FeaturedPerformanceSection({
  featured,
}: {
  featured: PerformanceOfTheWeekPayload | null;
}) {
  if (!featured) return null;

  const actorName = featured.actorName;
  const movieTitle = featured.movieTitle;
  const movieYear = featured.movieYear;
  const character = resolveCharacterDisplay({ character: featured.character });
  const poster =
    upgradePosterThumbRes(featured.moviePosterUrl)?.replace(
      "/t/p/w342/",
      "/t/p/w780/",
    ) ??
    featured.moviePosterUrl?.replace(/\/t\/p\/w\d+\//, "/t/p/w780/") ??
    null;
  const actorImage = upgradeActorImageRes(featured.actorImageUrl) ?? null;
  const rateHref = featured.rateHref;
  const pageHref = PERFORMANCE_OF_THE_WEEK_PATH;

  return (
    <section className="border-t border-white/[0.06] bg-black px-5 sm:px-8 py-14 sm:py-20">
      <div className="max-w-4xl mx-auto">
        <p
          className="text-center text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase text-[#FFD700]/70 mb-8 sm:mb-10"
          style={HERO_SANS}
        >
          <Link
            href={pageHref}
            className="hover:text-[#FFD700] transition-colors"
          >
            {PERFORMANCE_OF_THE_WEEK_SECTION_TITLE}
          </Link>
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,200px)_1fr] lg:grid-cols-[minmax(0,240px)_1fr] gap-8 sm:gap-10 lg:gap-12 items-center">
          <Link
            href={pageHref}
            prefetch={false}
            className="relative mx-auto sm:mx-0 w-[160px] sm:w-full aspect-[2/3] overflow-hidden rounded-md border border-white/[0.1] bg-zinc-950 block"
          >
            {poster ? (
              <Image
                src={poster}
                alt={`${actorName} as ${character} in ${movieTitle}`}
                fill
                className="object-cover"
                sizes="240px"
                priority={false}
              />
            ) : null}
          </Link>

          <div className="text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-3.5">
              {actorImage ? (
                <div className="relative w-12 sm:w-14 aspect-[2/3] overflow-hidden rounded-sm border border-white/[0.1] bg-zinc-950 shrink-0">
                  <Image
                    src={actorImage}
                    alt={actorName}
                    fill
                    className="object-cover"
                    sizes="56px"
                  />
                </div>
              ) : null}
              <h2
                className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-white leading-[1.1] tracking-tight"
                style={DISPLAY}
              >
                <Link
                  href={pageHref}
                  className="hover:text-[#FFD700] transition-colors"
                >
                  {actorName}
                </Link>
              </h2>
            </div>

            {character !== "Unknown" ? (
              <p className="mt-3 text-base sm:text-lg text-zinc-300">
                as <span className="text-[#FFD700] font-medium">{character}</span>
              </p>
            ) : null}
            <p className="mt-1 text-sm sm:text-base text-zinc-500">
              {movieTitle}
              {movieYear ? ` · ${movieYear}` : ""}
            </p>

            {featured.avgScore10 != null && featured.ratingCount > 0 ? (
              <p className="mt-3 text-sm text-zinc-400">
                <span className="text-[#FFD700] font-semibold tabular-nums">
                  {featured.avgScore10}/10
                </span>
                <span className="text-zinc-600"> · </span>
                {featured.ratingCount} community rating
                {featured.ratingCount === 1 ? "" : "s"}
              </p>
            ) : null}

            <p className="mt-5 sm:mt-6 text-[15px] sm:text-base text-zinc-400 leading-relaxed max-w-lg mx-auto sm:mx-0">
              This week&apos;s featured performance. Rate it and see how it
              stacks up with the community.
            </p>

            <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-center sm:items-stretch gap-3 sm:gap-4">
              <Link href={rateHref} prefetch={false} className="inline-flex">
                <span
                  className="inline-flex items-center gap-2 px-7 sm:px-8 py-3.5 rounded-md text-black text-sm sm:text-base font-bold tracking-wide transition-transform hover:scale-[1.02] min-h-[44px]"
                  style={{ background: GOLD }}
                >
                  Rate this performance
                  <FaArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
              <Link
                href={pageHref}
                prefetch={false}
                className="inline-flex items-center justify-center min-h-[44px] text-sm text-zinc-400 hover:text-[#FFD700] transition-colors underline-offset-4 hover:underline"
              >
                View Performance of the Week
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function HomePageClient({
  initialPopular = [],
  initialLegendary = [],
  initialRecent = [],
  featuredHero: featuredHeroProp,
  weeklyFeatured: weeklyFeaturedProp = null,
  faceoffEnabled = false,
}: {
  initialPopular?: EnrichedPerformance[];
  initialLegendary?: EnrichedPerformance[];
  initialRecent?: EnrichedPerformance[];
  featuredHero: FeaturedHeroPayload;
  weeklyFeatured?: PerformanceOfTheWeekPayload | null;
  faceoffEnabled?: boolean;
}) {
  const [clientResolvedFeatured, setClientResolvedFeatured] =
    useState<FeaturedHeroPayload | null>(null);
  const [weeklyFeatured, setWeeklyFeatured] =
    useState<PerformanceOfTheWeekPayload | null>(weeklyFeaturedProp);
  const [popular, setPopular] = useState<EnrichedPerformance[]>(initialPopular);
  const [legendary, setLegendary] =
    useState<EnrichedPerformance[]>(initialLegendary);
  const [recent, setRecent] = useState<EnrichedPerformance[]>(initialRecent);

  useEffect(() => {
    if (featuredHeroProp.rateHref !== "/discover" && featuredHeroProp.rateHref !== "/performances") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(buildByLookupUrl([fixedLandingHeroLookupTarget()]), {
          cache: "force-cache",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const rows = data.performances as EnrichedPerformance[] | undefined;
        if (!rows?.[0] || cancelled) return;
        setClientResolvedFeatured(buildFixedLandingHero(rows[0]));
      } catch {
        /* silent */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [featuredHeroProp.rateHref]);

  useEffect(() => {
    if (weeklyFeaturedProp) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/performance-of-the-week", {
          cache: "force-cache",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as PerformanceOfTheWeekPayload;
        if (!data?.actorName || cancelled) return;
        setWeeklyFeatured(data);
      } catch {
        /* silent */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [weeklyFeaturedProp]);

  useEffect(() => {
    const railsReady =
      popular.length >= LANDING_RAILS_MIN &&
      legendary.length >= LANDING_RAILS_MIN &&
      recent.length >= LANDING_RAILS_MIN;
    if (railsReady) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/performances/landing-rails", {
          cache: "force-cache",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data.popular) && data.popular.length > 0) {
          setPopular(data.popular);
        }
        if (Array.isArray(data.legendary) && data.legendary.length > 0) {
          setLegendary(data.legendary);
        }
        if (Array.isArray(data.recent) && data.recent.length > 0) {
          setRecent(data.recent);
        }
      } catch {
        /* silent — static rails fill gaps */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [popular.length, legendary.length, recent.length]);

  const activeFeatured = clientResolvedFeatured ?? featuredHeroProp;

  const popularFallback = popularRightNowTargets();
  const recentFallback = recentFavoritesTargets();

  // Prefer DB rows when complete enough; otherwise today's editorial slice
  // so missing catalog entries never drop posters from a rail.
  const popularItems =
    popular.length >= LANDING_RAILS_MIN ? null : popularFallback;
  const legendaryItems =
    legendary.length === LEGENDARY_PERFORMANCE_TARGETS.length
      ? null
      : FALLBACK_LEGENDARY;
  const recentItems =
    recent.length >= LANDING_RAILS_MIN ? null : recentFallback;

  return (
    <>
      <HeroSection featured={activeFeatured} faceoffEnabled={faceoffEnabled} />

      <div className="bg-black pt-4 sm:pt-6 pb-4">
        {!popularItems ? (
          <PosterRail
            title="Popular Right Now"
            performances={popular}
            characterTargets={POPULAR_RIGHT_NOW_CHARACTER_TARGETS}
            priorityCount={0}
          />
        ) : (
          <StaticPosterRail
            title="Popular Right Now"
            items={popularItems}
            priorityCount={0}
          />
        )}
        {!legendaryItems ? (
          <PosterRail
            title="Legendary Performances"
            performances={legendary}
            characterTargets={LEGENDARY_PERFORMANCE_TARGETS}
            priorityCount={0}
          />
        ) : (
          <StaticPosterRail
            title="Legendary Performances"
            items={legendaryItems}
            priorityCount={0}
          />
        )}
        {!recentItems ? (
          <PosterRail
            title="Recent Favorites"
            performances={recent}
            characterTargets={RECENT_FAVORITES_POOL}
            priorityCount={0}
          />
        ) : (
          <StaticPosterRail
            title="Recent Favorites"
            items={recentItems}
            priorityCount={0}
          />
        )}
      </div>

      <LastRatedStrip />

      <FeaturedPerformanceSection featured={weeklyFeatured} />

      <div className="bg-[#0a0a0a] border-y border-white/[0.05]">
        <LetsYouSection />
      </div>

      <ClosingStrip />
    </>
  );
}
