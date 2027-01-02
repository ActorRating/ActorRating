"use client";

import { HomeNavbar } from "./HomeNavbar";
import { Footer } from "./Footer";

interface LandingLayoutProps {
  children: React.ReactNode;
  customHeader?: boolean;
}

export function LandingLayout({
  children,
  customHeader = false,
}: LandingLayoutProps) {
  return (
    <div className="ar-site min-h-screen bg-background flex flex-col relative">
      {/* Navbar overlays hero — scrolls with page, not sticky */}
      {!customHeader && <HomeNavbar />}

      {/* Main content */}
      <main className="flex-1 w-full relative z-0">{children}</main>

      <Footer />
    </div>
  );
}
