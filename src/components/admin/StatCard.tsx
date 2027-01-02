import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

type StatCardProps = {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  href?: string;
};
export default function StatCard({
  title,
  value,
  subtitle,
  icon,
  href,
}: StatCardProps) {
  const content = (
    <>
      <span>
        {icon}
        {title}
        {href && <ArrowUpRight className="ar-open-report" />}
      </span>
      <strong data-long={String(value).length > 10}>
        {typeof value === "number" ? value.toLocaleString("en-US") : value}
      </strong>
      {subtitle && <small>{subtitle}</small>}
    </>
  );
  return href ? (
    <Link className="ar-metric" prefetch={false} href={href}>
      {content}
    </Link>
  ) : (
    <div className="ar-metric">{content}</div>
  );
}
