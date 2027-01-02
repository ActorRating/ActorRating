import { Award, Clapperboard, Crown, Eye, Star, Trophy } from "lucide-react";
import type { BadgeConfig } from "@/lib/badges";
import "./medals.css";

const emblems = {
  viewer: Eye,
  critic: Clapperboard,
  "senior-critic": Award,
  "elite-critic": Trophy,
  "first-rater": Star,
  "founding-member": Crown,
};

export function Medal({
  badge,
  locked = false,
}: {
  badge: BadgeConfig;
  locked?: boolean;
}) {
  const Icon = emblems[badge.id as keyof typeof emblems] ?? Star;
  return (
    <span
      className="ar-medal"
      aria-hidden
      data-metal={badge.id}
      data-locked={locked}
    >
      <span>
        <Icon strokeWidth={1.8} />
      </span>
    </span>
  );
}
export function Badge({
  badge,
  className = "",
}: {
  badge: BadgeConfig;
  className?: string;
}) {
  return (
    <span className={`ar-badge ${className}`}>
      <Medal badge={badge} />
      {badge.name}
    </span>
  );
}
