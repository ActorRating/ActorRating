import Link from "next/link";
import { UserProgressBar } from "@/components/dashboard/UserProgressBar";
import type { ReactNode } from "react";
import "./member.css";

export function MemberHeader({
  page,
  title,
  children,
}: {
  page: "Dashboard" | "Profile";
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="ar-member-head">
        <div>
          <p className="ar-label">My {page}</p>
          <h1>{title}</h1>
          <div className="ar-actions">{children}</div>
        </div>
        <UserProgressBar />
      </header>
      <nav className="ar-member-nav" aria-label="My account">
        {["Dashboard", "Profile", "Leaderboard"].map((label) => (
          <Link
            key={label}
            aria-current={page === label ? "page" : undefined}
            href={"/" + label.toLowerCase()}
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
