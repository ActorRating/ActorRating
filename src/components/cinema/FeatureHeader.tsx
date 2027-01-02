import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { FixedFillImage } from "@/components/media/FixedFillImage";

export function FeatureHeader({
  href,
  label,
  image,
  title,
  description,
  date,
}: {
  href: string;
  label: string;
  image?: string | null;
  title: string;
  description: string;
  date: Date;
}) {
  return (
    <header className="ar-feature-header">
      {image && (
        <div className="ar-cover">
          <FixedFillImage
            src={image}
            width={1150}
            height={640}
            className="object-cover object-[center_33%]"
            alt=""
            priority
          />
        </div>
      )}
      <div>
        <Link href={href} className="ar-label">
          <ArrowLeft size={17} />
          {label}
        </Link>
        <h1>{title}</h1>
        <p>{description}</p>
        <time dateTime={date.toISOString()}>
          {date.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: "UTC",
          })}
        </time>
      </div>
    </header>
  );
}
