"use client";

import Link from "next/link";
import { useCookieConsentContext } from "@/components/providers/CookieConsentProvider";
import { useUser } from "@/components/providers/SessionProvider";
import { useState, useEffect } from "react";
import { TmdbAttribution } from "@/components/attribution/TmdbAttribution";
import { FaInstagram, FaTiktok, FaXTwitter, FaYoutube } from "react-icons/fa6";

import Image from "next/image";
import { ArrowUp } from "lucide-react";

const SOCIALS = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/actorrating",
    Icon: FaInstagram,
  },
  {
    label: "X",
    href: "https://x.com/actorrating",
    Icon: FaXTwitter,
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@actorrating",
    Icon: FaTiktok,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@actorrating",
    Icon: FaYoutube,
  },
] as const;

const groups = [
  {
    title: "Explore",
    links: [
      ["Discover", "/discover"],
      ["Search", "/search"],
      ["Lists", "/lists"],
      ["Awards", "/awards"],
      ["Leaderboard", "/leaderboard"],
    ],
  },
  {
    title: "Community",
    links: [
      ["Stories", "/stories"],
      ["News", "/news"],
      ["Forum", "/forum"],
      ["Stats", "/stats"],
      ["Methodology", "/methodology"],
    ],
  },
  {
    title: "Popular actors",
    links: [
      ["Al Pacino", "/actors/al-pacino"],
      ["Meryl Streep", "/actors/meryl-streep"],
      ["Robert De Niro", "/actors/robert-de-niro"],
      ["Leonardo DiCaprio", "/actors/leonardo-dicaprio"],
    ],
  },
  {
    title: "ActorRating",
    links: [
      ["About", "/about"],
      ["Contact", "/contact"],
      ["Privacy policy", "/privacy"],
      ["Terms of service", "/terms"],
      ["KVKK", "/kvkk"],
    ],
  },
];

export function Footer() {
  const { openSettings } = useCookieConsentContext();
  const user = useUser();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <footer className="ar-footer">
      <div className="ar-foot-main">
        <div className="ar-foot-intro">
          <Link
            href={mounted && user ? "/dashboard" : "/"}
            className="ar-wordmark"
          >
            <Image src="/logo_navbar.png" alt="" width={64} height={64} />
            ActorRating
          </Link>
          <p>Discover, rate and share the performances that stay with you.</p>
          <div className="ar-socials">
            {SOCIALS.map(({ label, href, Icon }) => (
              <a
                href={href}
                key={label}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
              >
                <Icon aria-hidden />
              </a>
            ))}
          </div>
        </div>
        {groups.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h3>{title}</h3>
            {links.map(([name, href]) => (
              <Link key={href} prefetch={false} href={href}>
                {name}
              </Link>
            ))}
            {title === "Explore" && mounted && user && (
              <Link href="/dashboard">My dashboard</Link>
            )}
          </nav>
        ))}
      </div>
      <div className="ar-credits">
        <TmdbAttribution variant="footer" />
        <span>© {new Date().getUTCFullYear()} ActorRating</span>
        <button type="button" onClick={openSettings}>
          Cookie preferences
        </button>
        <button
          className="ar-circle"
          aria-label="Back to top"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "instant"
                : "smooth",
            })
          }
        >
          <ArrowUp size={18} />
        </button>
      </div>
    </footer>
  );
}
