"use client";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Star,
  TrendingUp,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { useGuestRatings, GUEST_RATING_LIMIT } from "@/hooks/useGuestRatings";
import {
  homeSpotlights as slides,
  type HomeRole,
} from "@/lib/home-featured-performance";
import { trackHomeRateClick } from "@/lib/analytics";
import { animateSpotlight } from "./motion";
import { RatingPanel } from "./RatingPanel";
import { FaceOff } from "./FaceOff";
import { CinemaNav, Overlay, Art, useBookmarks } from "./CinemaNav";

const lists = [
  ["Oscar-winning turns", "hat", "oscar-winning-performances-rated"],
  ["Cillian Murphy, ranked", "atom", "cillian-murphy-performances-ranked"],
  ["Unforgettable villains", "ledger2", "best-villain-performances-rated"],
];
type Panel = "gallery" | HomeRole | null;

function Score({ p }: { p: HomeRole }) {
  return p.score ? (
    <span className="badge">
      <Star aria-hidden />
      {p.score}
    </span>
  ) : null;
}

function Gallery({
  roles,
  actions,
  rate,
}: {
  roles: HomeRole[];
  actions: (p: HomeRole) => ReactNode;
  rate: (p: HomeRole) => void;
}) {
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const dragged = useRef(false);
  const wheel = useRef(0);
  const n = roles.length;
  const step = (d: number) => setIndex((prev) => (prev + d + n) % n);
  const current = roles[index];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setIndex((i) => (i + (e.key === "ArrowLeft" ? -1 : 1) + n) % n);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [n]);
  return (
    <>
      <div
        className="glow"
        style={{ backgroundImage: `url(/cinema/${current.image}.webp)` }}
      />
      <h2 id="panelTitle">
        <TrendingUp />
        Featured performances
      </h2>
      <div
        className="stage"
        onPointerDown={(e) => {
          start.current = e.clientX;
          dragged.current = false;
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
        onPointerUp={(e) => {
          if (start.current === null) return;
          const distance = e.clientX - start.current;
          start.current = null;
          if (Math.abs(distance) > 42) {
            dragged.current = true;
            step(distance < 0 ? 1 : -1);
          }
        }}
        onWheel={(e) => {
          if (
            Math.abs(e.deltaX) > Math.max(12, Math.abs(e.deltaY)) &&
            Date.now() - wheel.current > 460
          ) {
            wheel.current = Date.now();
            step(Math.sign(e.deltaX));
          }
        }}
      >
        {roles.map((p, i) => {
          const offset =
              ((i - index + n + Math.floor(n / 2)) % n) - Math.floor(n / 2),
            a = Math.abs(offset),
            dir = Math.sign(offset);
          return (
            <button
              key={p.image}
              className="film"
              disabled={a > 2}
              aria-current={a === 0}
              tabIndex={a === 0 ? 0 : -1}
              style={{
                zIndex: 9 - a,
                opacity: a > 2 ? 0 : 1,
                filter: `brightness(${a === 0 ? 1 : a === 1 ? 0.78 : 0.49})`,
                transform: `translateX(${dir * ([0, 83, 145][a] ?? 185)}%) translateZ(${-a * 155}px) rotateY(${-dir * (a === 1 ? 34 : 49)}deg)`,
              }}
              onClick={(e) => {
                if (dragged.current && e.detail) return;
                if (a) setIndex(i);
                else rate(p);
              }}
            >
              <Art p={p} />
              <Score p={p} />
              <span className="caption">
                <b>{p.actor}</b>
                <span>
                  {p.movie} · {p.year}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="reel">
        <button
          className="circle"
          aria-label="Previous card"
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </button>
        <div id="steps">
          {roles.map((p, i) => (
            <button
              key={p.image}
              aria-label={p.actor}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <button
          className="circle"
          aria-label="Next card"
          onClick={() => step(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="actions" aria-live="polite">
        <span className="sr-only">{current.actor}</span>
        {actions(current)}
      </div>
    </>
  );
}

export function CinemaHome({
  roles,
  faceoffEnabled,
}: {
  roles: HomeRole[];
  faceoffEnabled: boolean;
}) {
  const [index, setIndex] = useState(0);
  const bookmarks = useBookmarks();
  const { bookmark } = bookmarks;
  const [panel, setPanel] = useState<Panel>(null);
  const { status } = useSession();
  const guest = useGuestRatings();

  const hero = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const current = roles.find((r) => r.image === slides[index])!;
  const items = [...roles.slice(1), roles[0]];
  const existing = (p: HomeRole) =>
    guest.ratings.find(
      (r) => r.actorId === p.ids?.actorId && r.movieId === p.ids?.movieId,
    );
  const canRate = (p: HomeRole) =>
    p.ids &&
    status === "unauthenticated" &&
    (guest.count < GUEST_RATING_LIMIT || existing(p));
  const target = useRef(0);
  const [previous, setPrevious] = useState<number | null>(null);
  function change(by: number) {
    const dest = (target.current + by + slides.length) % slides.length;
    target.current = dest;
    const commit = () => {
      if (target.current !== dest || dest === index) return;
      setPrevious(index);
      setIndex(dest);
    };
    if (!dest) {
      commit();
      return;
    }
    const img = new window.Image();
    img.src = "/cinema/" + slides[dest] + "-wide.webp";
    if (!img.decode) {
      commit();
      return;
    }
    img.decode().then(commit, () => {
      if (img.naturalWidth) commit();
      else if (target.current === dest) target.current = index;
    });
  }
  useEffect(() => {
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (conn?.saveData || conn?.effectiveType?.includes("2g")) return;
    const timer = window.setTimeout(() => {
      for (const delta of [1, -1]) {
        const name = slides[(index + delta + slides.length) % slides.length];
        if (name === "atom") continue;
        const img = new window.Image();
        img.fetchPriority = "low";
        img.src = "/cinema/" + name + "-wide.webp";
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [index]);
  useEffect(() => {
    if (previous === null) return;
    const timer = window.setTimeout(() => setPrevious(null), 650);
    return () => window.clearTimeout(timer);
  }, [previous, index]);
  const goRate = (p: HomeRole) => {
    if (canRate(p)) setPanel(p);
    else window.location.assign(p.href);
  };
  useEffect(() => {
    if (!panel) return animateSpotlight(hero.current!, slides[index]);
  }, [index, panel]);
  function intercept(e: MouseEvent<HTMLAnchorElement>, p: HomeRole) {
    if (
      !canRate(p) ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    )
      return;
    e.preventDefault();
    setPanel(p);
  }
  function actions(p: HomeRole) {
    return (
      <>
        <a
          className="primary"
          href={p.href}
          onClick={(e) => {
            if (!panel) trackHomeRateClick("hero");
            intercept(e, p);
          }}
        >
          <Star />
          {existing(p) ? "Edit rating" : "Rate performance"}
        </a>
        {bookmark(p)}
      </>
    );
  }
  function scrollRail(d: number) {
    const el = rail.current!;
    const step =
      el.children[1].getBoundingClientRect().left -
      el.children[0].getBoundingClientRect().left;
    const max = el.scrollWidth - el.clientWidth;
    const left =
      d > 0 && el.scrollLeft >= max - 2
        ? 0
        : d < 0 && el.scrollLeft < 2
          ? max
          : el.scrollLeft +
            d * step * Math.max(1, Math.round(el.clientWidth / step / 2));
    el.scrollTo({
      left,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <div className="ar-cinema">
      <CinemaNav
        faceoffEnabled={faceoffEnabled}
        items={items}
        bookmarks={bookmarks}
        onSelect={intercept}
      />
      <section
        ref={hero}
        className="hero"
        aria-label="Featured performances"
        aria-roledescription="carousel"
        onTouchStart={(e) => {
          swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          if (!swipe.current) return;
          const end = e.changedTouches[0],
            dx = end.clientX - swipe.current.x;
          if (
            Math.abs(dx) >
            Math.max(55, Math.abs(end.clientY - swipe.current.y) * 1.8)
          )
            change(dx < 0 ? 1 : -1);
          swipe.current = null;
        }}
      >
        <div id="scene" aria-hidden>
          {previous !== null && (
            <div
              className={"picture outgoing frame" + previous}
              key={"last-" + previous}
            >
              {previous === 0 ? (
                <>
                  <Image
                    className="smoke"
                    unoptimized
                    src="/cinema/cloud-wide.webp"
                    width={1920}
                    height={1080}
                    alt=""
                  />
                  <Image
                    unoptimized
                    className="lead"
                    src="/cinema/portrait-wide.webp"
                    width={1920}
                    height={1080}
                    alt=""
                  />
                </>
              ) : (
                <Image
                  className="backdrop"
                  unoptimized
                  width={1920}
                  height={1080}
                  alt=""
                  src={"/cinema/" + slides[previous] + "-wide.webp"}
                />
              )}
            </div>
          )}
          {index === 0 ? (
            <div key="atom" className="picture">
              <Image
                className="smoke"
                unoptimized
                priority
                src="/cinema/cloud-wide.webp"
                width={1920}
                height={1080}
                alt=""
              />
              <Image
                className="lead"
                unoptimized
                priority
                src="/cinema/portrait-wide.webp"
                width={1920}
                height={1080}
                alt=""
              />
            </div>
          ) : (
            <div className={`picture frame${index}`} key={current.image}>
              <Image
                unoptimized
                loading="eager"
                className="backdrop"
                src={`/cinema/${current.image}-wide.webp`}
                width={1920}
                height={1080}
                alt=""
              />
            </div>
          )}
        </div>
        <canvas id="air" aria-hidden />
        <div className="content">
          <div className="overline">
            <svg viewBox="0 0 30 32" id="laurel" aria-hidden="true">
              <g fill="currentColor">
                <path d="M26 30Q6 27 7 9Q5 28 25 31M7 11Q5 4 12 1Q12 6 7 11M7 16Q1 13 2 6Q7 10 7 16M8 20Q2 20 0 13Q6 15 8 20M11 24Q3 26 1 20Q8 20 11 24M17 28Q10 32 5 26Q12 25 17 28M23 30Q19 34 12 31Q16 29 23 30M8 15Q8 10 14 8Q13 13 8 15M10 20Q8 14 15 12Q14 17 10 20M14 24Q11 19 16 16Q17 20 14 24M19 27Q15 24 18 20Q21 23 19 27M24 29Q20 28 21 24Q24 25 24 29" />
              </g>
            </svg>
            Rate actors by role
            <svg viewBox="0 0 30 32" aria-hidden>
              <use href="#laurel" />
            </svg>
          </div>
          <div aria-live="polite">
            <div className="intro" key={current.image}>
              <h1 className={current.actor.length > 15 ? "long-name" : ""}>
                {current.actor}
              </h1>
              <div
                className={
                  current.movie.length > 26 ? "byline long-film" : "byline"
                }
              >
                <b>{current.movie}</b>
                <i />
                {current.year}
                <i />
                <span>as {current.role}</span>
              </div>
            </div>
          </div>
          <div className="stat">
            <canvas className="sculpt" width={172} height={172} aria-hidden />
            {current.score ? (
              <>
                <strong>{current.score}</strong>
                <span className="max">/ 10</span>
                <i />
                <span id="count">From {current.count} ratings</span>
              </>
            ) : (
              <span id="count">What score would you give this role?</span>
            )}
          </div>
          <div className="actions">{actions(current)}</div>
          <p className="promise">
            {guest.count >= GUEST_RATING_LIMIT
              ? "Sign in to keep your ratings together."
              : current.score
                ? "Compare your score instantly. No sign-up needed."
                : "Give a quick score or rate five acting skills."}
          </p>
        </div>
        <div className="pager">
          0{index + 1}
          <div className="progress">
            <div style={{ width: `${(index + 1) * 20}%` }} />
          </div>
          <span>05</span>
          <button
            aria-label="Previous spotlight"
            className="circle"
            onClick={() => change(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next spotlight"
            className="circle"
            onClick={() => change(1)}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
      <section className="section trending">
        <div className="heading">
          <h2>
            <TrendingUp />
            Featured performances
          </h2>
          <div className="controls">
            <button className="link" onClick={() => setPanel("gallery")}>
              View all <ArrowUpRight />
            </button>
            <button
              className="circle"
              aria-label="Previous performances"
              onClick={() => scrollRail(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="circle"
              aria-label="Next performances"
              onClick={() => scrollRail(1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div id="rail" ref={rail}>
          {items.map((p) => (
            <article
              key={p.image}
              className="card"
              onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                const el = e.currentTarget,
                  rect = el.getBoundingClientRect();
                el.style.setProperty(
                  "--tilt",
                  ((e.clientX - rect.left) / rect.width - 0.5) * 12 + "deg",
                );
                el.style.setProperty(
                  "--mx",
                  `${(100 * (e.clientX - rect.left)) / rect.width}%`,
                );
                el.style.setProperty(
                  "--my",
                  `${(100 * (e.clientY - rect.top)) / rect.height}%`,
                );
              }}
            >
              <a
                className="tile"
                href={p.href}
                onClick={(e) => intercept(e, p)}
              >
                <Art p={p} />
                <Score p={p} />
                <span className="label">
                  <b>{p.actor}</b>
                  <small>{p.movie}</small>
                </span>
                <span className="glare" />
              </a>
              {bookmark(p, true)}
            </article>
          ))}
        </div>
      </section>
      {faceoffEnabled && <FaceOff />}
      <section className="section">
        <div className="heading">
          <h2>
            <Layers />
            Curated lists
          </h2>
          <Link className="link" href="/lists">
            View all <ArrowUpRight />
          </Link>
        </div>
        <div id="editions">
          {lists.map(([name, img, slug]) => (
            <Link
              key={slug}
              href={`/lists/${slug}`}
              prefetch={false}
              className="list"
            >
              <Image
                unoptimized
                width={900}
                height={506}
                src={`/cinema/${img}${img === "atom" ? "" : "-wide"}.webp`}
                alt=""
              />
              <span>
                <b>
                  {name}
                  <ArrowUpRight />
                </b>
              </span>
            </Link>
          ))}
        </div>
      </section>
      {panel && (
        <Overlay wide={panel === "gallery"} close={() => setPanel(null)}>
          {panel === "gallery" ? (
            <Gallery roles={items} rate={goRate} actions={actions} />
          ) : (
            <RatingPanel
              key={panel.image}
              role={panel}
              roles={items}
              guest={guest}
              next={goRate}
              save={bookmark(panel)}
            />
          )}
        </Overlay>
      )}
    </div>
  );
}
