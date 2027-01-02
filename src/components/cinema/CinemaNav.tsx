"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type MouseEvent,
} from "react";
import {
  Bookmark,
  ChevronDown,
  Menu,
  Search,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import type { HomeRole } from "@/lib/home-featured-performance";
import { trackSearchUsed, trackFaceOff } from "@/lib/analytics";
import "./cinema.css";

const saveKey = "ar:bookmarks:v1";

export function Art({ p }: { p: HomeRole }) {
  return (
    <Image
      unoptimized
      width={1050}
      height={590}
      loading="lazy"
      alt=""
      draggable={false}
      src={`/cinema/${p.image}.webp`}
      style={{ objectPosition: p.focus + "% center" }}
    />
  );
}

export function Overlay({
  children,
  wide,
  close,
}: {
  children: ReactNode;
  wide: boolean;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const old = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    el.showModal();
    return () => {
      el.close();
      document.documentElement.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="panelTitle"
      className={wide ? "gallery" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div id="panel">
        <button className="circle close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function useBookmarks() {
  const [saved, setSaved] = useState<string[]>([]);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(saveKey) || "[]");
      if (Array.isArray(value))
        setSaved(value.filter((k) => typeof k === "string"));
    } catch {}
  }, []);
  useEffect(() => {
    if (!warning) return;
    const id = setTimeout(() => setWarning(""), 3000);
    return () => clearTimeout(id);
  }, [warning]);
  function bookmark(p: HomeRole, compact = false) {
    const active = saved.includes(p.image);
    return (
      <button
        type="button"
        aria-label={`${active ? "Unsave" : "Save"} ${p.actor} in ${p.movie}`}
        aria-pressed={active}
        className={`${compact ? "card-save" : "secondary"} ${active ? "on" : ""}`}
        onClick={() => {
          const next = active
            ? saved.filter((k) => k !== p.image)
            : [p.image, ...saved];
          setSaved(next);
          try {
            localStorage.setItem(saveKey, JSON.stringify(next));
          } catch {
            setWarning("Saved changes last only until this page closes.");
          }
        }}
      >
        <Bookmark />
        {!compact && (active ? "Saved" : "Save")}
      </button>
    );
  }

  return { saved, bookmark, warning };
}

type NavPanel = "menu" | "search" | "saved" | null;

export function CinemaNav({
  items,
  faceoffEnabled,
  bookmarks,
  onSelect,
}: {
  items: HomeRole[];
  faceoffEnabled: boolean;
  bookmarks: ReturnType<typeof useBookmarks>;
  onSelect?: (event: MouseEvent<HTMLAnchorElement>, role: HomeRole) => void;
}) {
  const [panel, setPanel] = useState<NavPanel>(null);
  const { status } = useSession();
  const { saved, bookmark, warning } = bookmarks;
  const [query, setQuery] = useState("");
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [hash, setHash] = useState("");
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        setPanel("search");
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);

  const links = [
    ["Discover", "/discover"],
    ["Top Rated", "/discover#discover-top-rated-heading"],
    ...(faceoffEnabled ? [["Face-Off", "/faceoff"]] : []),
    ["Lists", "/lists"],
  ];
  const results =
    panel === "saved"
      ? items.filter((p) => saved.includes(p.image))
      : items.filter((p) =>
          normalize([p.actor, p.movie, p.role, p.year].join(" ")).includes(
            normalize(query.trim()),
          ),
        );
  const nav = (name: string, url: string, className: string) => (
    <Link
      key={url}
      aria-current={className === "current" ? "page" : undefined}
      className={className}
      prefetch={false}
      href={url}
      onClick={() => {
        setPanel(null);
        setHash(url.includes("#") ? url.slice(url.indexOf("#")) : "");
        if (isHome && url === "/faceoff")
          trackFaceOff("faceoff_homepage_click", { source: "homepage" });
      }}
    >
      {name}
    </Link>
  );

  return (
    <>
      <header>
        <Link
          href={status === "authenticated" ? "/dashboard" : "/"}
          className="brand"
        >
          <Image
            src="/logo_navbar.png"
            width={72}
            height={72}
            priority
            alt=""
          />
          ActorRating
        </Link>
        <nav aria-label="Main">
          {links.map(([name, url], i) =>
            nav(
              name,
              url,
              (isHome && i === 0) ||
                pathname + hash === url ||
                (url === "/lists" && pathname.startsWith("/lists/"))
                ? "current"
                : "",
            ),
          )}
        </nav>
        <div className="tools">
          <button
            aria-label="Search"
            className="search"
            onClick={() => setPanel("search")}
          >
            <Search />
            <span>Search actors, movies…</span>
          </button>
          <button
            aria-label="Saved performances"
            className="saved-icon"
            onClick={() => setPanel("saved")}
          >
            <Bookmark />
          </button>
          <button
            aria-label="Account and menu"
            className="profile"
            onClick={() => setPanel("menu")}
          >
            <UserRound />
            <ChevronDown />
          </button>
          <button
            aria-label="Menu"
            className="menu"
            onClick={() => setPanel("menu")}
          >
            <Menu />
          </button>
        </div>
      </header>
      {panel && (
        <Overlay wide={false} close={() => setPanel(null)}>
          {panel === "menu" ? (
            <div className="box">
              <h2 id="panelTitle">ActorRating</h2>
              {[
                ...(status === "authenticated"
                  ? [
                      ["Dashboard", "/dashboard"],
                      ["Profile", "/profile"],
                    ]
                  : [
                      ["Sign in", "/auth/signin"],
                      ["Join free", "/auth/register"],
                    ]),
                ...links,
                ["Awards", "/awards"],
                ["Leaderboard", "/leaderboard"],
                ["Forum", "/forum"],
                ["Stories", "/stories"],
                ["News", "/news"],
              ].map(([name, url]) => nav(name, url, "line"))}
            </div>
          ) : (
            <div className="box">
              <h2 id="panelTitle">
                {panel === "search"
                  ? "Find a performance"
                  : "Saved performances"}
              </h2>
              {panel === "search" ? (
                <form
                  className="find"
                  role="search"
                  action="/search"
                  onSubmit={(e) => {
                    if (!query.trim()) e.preventDefault();
                    else
                      trackSearchUsed({
                        query: query.trim(),
                        surface: "navbar",
                      });
                  }}
                >
                  <Search />
                  <input
                    autoFocus
                    type="search"
                    aria-label="Search actors and movies"
                    name="q"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search actors, movies…"
                    required
                  />
                  <button type="submit" className="link">
                    Search all
                  </button>
                </form>
              ) : (
                <p className="hint">Bookmarks are stored on this device.</p>
              )}
              {results.map((p) => (
                <div key={p.image} className="row">
                  <a
                    href={p.href}
                    onClick={(e) => {
                      onSelect?.(e, p);
                      if (e.defaultPrevented) setPanel(null);
                    }}
                  >
                    <Art p={p} />
                    <span className="info">
                      <b>{p.actor}</b>
                      <small>
                        {p.movie} · {p.year}
                      </small>
                    </span>
                    {p.score && (
                      <span className="medal">
                        <Star />
                        {p.score}
                      </span>
                    )}
                  </a>
                  {bookmark(p, true)}
                </div>
              ))}
              {!results.length && (
                <p className="empty">
                  {panel === "search"
                    ? "Press Enter to search the full catalog."
                    : "Save a performance to rate it later."}
                </p>
              )}
            </div>
          )}
        </Overlay>
      )}
      {warning && (
        <aside className="active" role="status">
          {warning}
        </aside>
      )}
    </>
  );
}
function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
