"use client";
import { CinemaNav, useBookmarks } from "@/components/cinema/CinemaNav";
import { homePerformances } from "@/lib/home-featured-performance";
import { isFaceOffUiEnabled } from "@/lib/faceoff/constants";

const items = homePerformances([]);

export function HomeNavbar({ inFlow = false }: { inFlow?: boolean }) {
  const bookmarks = useBookmarks();
  return (
    <div
      className={
        inFlow ? "ar-cinema ar-nav-inline" : "ar-cinema ar-nav-overlay"
      }
    >
      <CinemaNav
        items={items}
        bookmarks={bookmarks}
        faceoffEnabled={isFaceOffUiEnabled()}
      />
    </div>
  );
}
