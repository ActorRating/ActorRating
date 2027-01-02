"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AdminNav() {
  const pathname = usePathname();

  const navItems = [
    {
      href: "/admin",
      label: "Dashboard",
      match: (path: string) => path === "/admin" || path.startsWith("/admin?"),
    },
    {
      href: "/admin/movies",
      label: "Movies",
      match: (path: string) => path.startsWith("/admin/movies"),
    },
    {
      href: "/admin/add-movies",
      label: "Add Movies",
      match: (path: string) => path.startsWith("/admin/add-movies"),
    },
    {
      href: "/admin/editorial",
      label: "Editorial",
      match: (path: string) => path.startsWith("/admin/editorial"),
    },
    {
      href: "/admin/radar-cards",
      label: "Radar Cards",
      match: (path: string) => path.startsWith("/admin/radar-cards"),
    },
    {
      href: "/admin/performance-of-the-week",
      label: "POTW",
      match: (path: string) =>
        path.startsWith("/admin/performance-of-the-week"),
    },
    {
      href: "/admin/arie",
      label: "ARIE",
      match: (path: string) => path.startsWith("/admin/arie"),
    },
    {
      href: "/admin/plus-reservations",
      label: "Plus",
      match: (path: string) => path.startsWith("/admin/plus-reservations"),
    },
  ];

  return (
    <header className="ar-admin-bar">
      <div>
        <Link href="/" className="ar-admin-brand">
          <Image src="/logo_navbar.png" width={42} height={42} alt="" />
          ActorRating
        </Link>
        <span className="ar-label">Admin</span>
        <nav aria-label="Admin tools">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.match(pathname) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
