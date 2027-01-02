import Image, { type ImageProps } from "next/image";
import { tmdbImageForCssPx } from "@/lib/tmdb-image-size";

/**
 * Portrait/poster that fills a sized box.
 *
 * Do not pass `fill` + `sizes`. Next.js then builds a srcset through the
 * largest device width (3840) and sets `src` to that file. Browsers request
 * it for small posters. `width`/`height` emit a 1x/2x srcset capped at this
 * display size, which stays sharp at 2× without the 3840 download.
 */
export function FixedFillImage({
  src,
  alt,
  width,
  height,
  className = "object-cover object-top",
  priority = false,
  onLoad,
  onError,
}: {
  src: string;
  alt: string;
  /** Max CSS width of the box, in pixels. */
  width: number;
  height: number;
  className?: string;
  priority?: boolean;
  onLoad?: ImageProps["onLoad"];
  onError?: ImageProps["onError"];
}) {
  const sized = tmdbImageForCssPx(src, width) ?? src;
  return (
    <Image
      src={sized}
      // These sources are already sized by the CDN or encoded for display locally.
      unoptimized={
        sized.startsWith("https://image.tmdb.org/t/p/") ||
        sized.startsWith("/cinema/")
      }
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      onLoad={onLoad}
      onError={onError}
      className={`absolute inset-0 h-full w-full ${className}`}
      style={{ width: "100%", height: "100%" }}
    />
  );
}

export function portraitFallback(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0] ?? "").join("");
  return letters.toUpperCase() || "—";
}
