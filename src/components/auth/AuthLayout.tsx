"use client";

import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export type AuthLayoutProps = {
  /** Desktop left column headline + mobile primary title (below logo on small screens) */
  heroTitle: string;
  /** Desktop left column supporting text */
  heroSubtitle: string;
  /** Mobile line under hero title; defaults to `heroSubtitle` */
  heroSubtitleMobile?: string;
  /** Title inside the elevated card (desktop); card context */
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export function AuthLayout({
  heroTitle,
  heroSubtitle,
  heroSubtitleMobile,
  title,
  subtitle,
  children,
}: AuthLayoutProps) {
  const mobileSub = heroSubtitleMobile ?? heroSubtitle;

  return (
    <main className="ar-site ar-auth">
      <div className="ar-auth-intro">
        <Link href="/" className="ar-wordmark">
          <Image
            src="/logo_navbar.png"
            width={72}
            height={72}
            alt=""
            priority
          />
          ActorRating
        </Link>
        <div>
          <h1>{heroTitle}</h1>
          <p className="hidden lg:block">{heroSubtitle}</p>
          <p className="lg:hidden">{mobileSub}</p>
        </div>
      </div>
      <div className="ar-auth-side">
        <div className="ar-auth-card">
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
          {children}
        </div>
        <Link href="/">
          <ArrowLeft size={16} /> Back to home
        </Link>
      </div>
    </main>
  );
}
