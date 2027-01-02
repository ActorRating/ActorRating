"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type AdminTabId } from "@/lib/admin/tabs";

const TABS: Array<{ id: AdminTabId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "traffic", label: "Traffic" },
  { id: "x", label: "X" },
  { id: "users", label: "Users" },
  { id: "ratings", label: "Ratings" },
];

export default function AdminTabs({ active }: { active: AdminTabId }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function hrefFor(tab: AdminTabId) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (tab === "overview") params.delete("tab");
    else params.set("tab", tab);
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  return (
    <nav aria-label="Reports" className="ar-admin-tabs">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={hrefFor(tab.id)}
          aria-current={active === tab.id ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
