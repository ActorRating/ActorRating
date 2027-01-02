"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
  X,
} from "lucide-react";
import { FixedFillImage } from "@/components/media/FixedFillImage";

type ListCard = {
  slug: string;
  title: string;
  group: string;
  art: string | null;
  count: number;
  keywords: string;
};
const picks = [
  [
    "best-villain-performances-rated",
    "From a quiet threat to outright chaos, which villains still haunt you?",
  ],
  [
    "daniel-day-lewis-performances-ranked",
    "An oilman, a dressmaker, a president. Follow the actor through a career of transformations.",
  ],
  [
    "ledger-vs-phoenix-joker-compared",
    "Two Jokers, a decade apart. Which performance gets under your skin?",
  ],
];
function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f.'’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function ListLibrary({ cards }: { cards: ListCard[] }) {
  const [slide, setSlide] = useState(0);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("All");
  const shelf = picks.flatMap(([slug, teaser]) => {
    const item = cards.find((c) => c.slug === slug);
    return item ? [{ ...item, teaser }] : [];
  });
  const hero = shelf[slide];
  const groups = ["All", ...new Set(cards.map((c) => c.group).sort())];
  const term = normalize(query);
  const results = cards.filter(
    (c) =>
      (group === "All" || group === c.group) &&
      (!term || normalize(c.title + " " + c.keywords).includes(term)),
  );
  function move(delta: number) {
    setSlide((current) => (current + delta + shelf.length) % shelf.length);
  }
  function clear() {
    setGroup("All");
    setQuery("");
  }
  return (
    <div className="ar-collection">
      {hero && (
        <section
          className="ar-marquee"
          aria-label="Featured lists"
          aria-roledescription="carousel"
        >
          {hero.art && (
            <div className="ar-marquee-art" key={hero.slug}>
              <FixedFillImage
                src={hero.art}
                alt=""
                width={1440}
                height={810}
                priority
                className="object-cover object-[50%_24%]"
              />
            </div>
          )}
          <div
            className="ar-marquee-copy"
            aria-live="polite"
            aria-atomic="true"
          >
            <span className="ar-label">
              <Layers size={17} aria-hidden />
              Featured list
            </span>
            <h2>{hero.title}</h2>
            <p>{hero.teaser}</p>
            <Link
              prefetch={false}
              className="ar-gold"
              href={`/lists/${hero.slug}`}
            >
              Explore list <ArrowRight aria-hidden size={18} />
            </Link>
          </div>
          {shelf.length > 1 && (
            <div className="ar-marquee-nav">
              <span aria-hidden>
                {String(slide + 1).padStart(2, "0")}{" "}
                <span>/ 0{shelf.length}</span>
              </span>
              <button
                className="ar-circle"
                aria-label="Previous featured list"
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="ar-circle"
                aria-label="Next featured list"
                onClick={() => move(1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </section>
      )}
      <div className="ar-lists-browse">
        <div className="ar-lists-tools">
          <h1>
            Curated lists{" "}
            <span aria-live="polite" aria-label={`${results.length} lists`}>
              {results.length}
            </span>
          </h1>
          <div
            className="ar-lists-filter"
            role="group"
            aria-label="Filter lists"
          >
            {groups.map((name) => (
              <button
                key={name}
                aria-pressed={group === name}
                onClick={() => setGroup(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="ar-lists-search">
            <Search size={18} aria-hidden />
            <input
              type="text"
              inputMode="search"
              aria-label="Search lists by actor, film or title"
              placeholder="Find an actor, film or list"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setQuery("");
              }}
            />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Clear search">
                <X size={18} />
              </button>
            )}
          </div>
        </div>
        {results.length ? (
          <ul className="ar-list-grid">
            {results.map((card, i) => (
              <li key={card.slug}>
                <Link prefetch={false} href={`/lists/${card.slug}`}>
                  <div className="ar-edition-art">
                    {card.art && (
                      <FixedFillImage
                        src={card.art}
                        alt=""
                        width={540}
                        height={330}
                        priority={i < 3}
                        className="object-cover object-[50%_35%]"
                      />
                    )}
                    <span>
                      {card.count}{" "}
                      {card.count === 1 ? "performance" : "performances"}
                    </span>
                  </div>
                  <div className="ar-edition-copy">
                    <h2>{card.title}</h2>
                    <ArrowUpRight size={22} aria-hidden />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="ar-lists-empty" role="status">
            {cards.length ? (
              <>
                <p>No lists match your search.</p>
                <button className="ar-outline" onClick={clear}>
                  Show all lists
                </button>
              </>
            ) : (
              <p>No lists published yet.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
