import { InstantNavLink } from "@/components/ui/InstantNavLink";
import { FixedFillImage } from "@/components/media/FixedFillImage";
import type { EditorialCard } from "@/lib/editorial/load-editorial";
import { ArrowUpRight } from "lucide-react";

export function EditorialIndexGrid({
  items,
  variant = "stories",
  preview = false,
}: {
  items: EditorialCard[];
  variant?: "stories" | "news";
  preview?: boolean;
}) {
  if (!items.length) return <p>No articles published yet.</p>;
  const Title = preview ? "h3" : "h2";
  return (
    <div className={`ar-${variant} ${preview ? "ar-preview" : ""}`}>
      {items.map((item, i) => {
        const cover = item.coverImage || item.moviePoster || item.actorImage;
        const featured = variant === "stories" && i === 0;
        return (
          <InstantNavLink
            key={item.href}
            href={item.href}
            prefetch={false}
            className={featured ? "ar-article ar-lead" : "ar-article"}
          >
            {cover && (
              <div className="ar-cover">
                <FixedFillImage
                  src={cover}
                  width={featured ? 940 : 420}
                  height={featured ? 520 : 250}
                  alt=""
                  className="object-cover object-[center_30%]"
                />
              </div>
            )}
            <div className="ar-article-title">
              <time dateTime={item.publishedAt}>
                {new Date(item.publishedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </time>
              <Title>{item.title}</Title>
              {(!preview || featured) && <p>{item.description}</p>}
            </div>
            <ArrowUpRight size={19} aria-hidden />
          </InstantNavLink>
        );
      })}
    </div>
  );
}
