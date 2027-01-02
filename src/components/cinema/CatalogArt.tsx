import Image from "next/image";
import { homeSelection } from "@/lib/home-featured-performance";

export function CatalogArt({
  actor,
  movie,
  year,
  src,
}: {
  actor?: string;
  movie?: string;
  year?: number;
  src?: string | null;
}) {
  const still = homeSelection.find(
    (p) =>
      (!actor || p.actor === actor) &&
      (!movie || p.movie === movie) &&
      (!year || p.year === year),
  );
  const image = still ? `/cinema/${still.image}.webp` : src;
  if (!image) return null;
  return (
    <div
      aria-hidden
      className={still ? "ar-backdrop ar-still" : "ar-backdrop"}
      style={
        { "--focus": still ? still.focus + "%" : "50%" } as React.CSSProperties
      }
    >
      <Image
        priority
        unoptimized={!!still}
        src={image}
        width={still ? 960 : 350}
        height={540}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
}
