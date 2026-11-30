"use client"

import React from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

const GOLD_CTA =
  "linear-gradient(135deg, #FFE55C 0%, #FFD700 40%, #FFA500 85%, #FF8C00 100%)"

interface RatePerformanceCTAProps {
  /**
   * URL to the rate page (e.g., /rate/[movieSlug]/[actorSlug])
   */
  rateUrl: string
  /**
   * Display variant:
   * - 'button' - Full button for cards/hubs (default)
   * - 'inline' - Inline button for list entries
   * - 'compact' - Compact button for dense layouts
   */
  variant?: "button" | "inline" | "compact"
  /**
   * Optional performance ID for tracking
   */
  performanceId?: string
  /**
   * Additional CSS classes
   */
  className?: string
  /**
   * Whether this is for a card layout (affects sizing)
   */
  fullWidth?: boolean
}

/**
 * Shared "Rate this performance" CTA component used across:
 * - /lists/[slug] pages
 * - /movies/[slug]/best-performances hubs
 * - /actors/[slug] filmography
 *
 * Accessible by keyboard and screen readers, visible on mobile without hover.
 */
export function RatePerformanceCTA({
  rateUrl,
  variant = "button",
  performanceId,
  className = "",
  fullWidth = true,
}: RatePerformanceCTAProps) {
  const baseClasses =
    "inline-flex items-center justify-center gap-2 font-bold text-black transition-transform duration-200 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-[#FFD700] focus:ring-offset-2 focus:ring-offset-black"

  if (variant === "inline") {
    return (
      <a
        href={rateUrl}
        data-rate-performance-id={performanceId}
        className={`${baseClasses} rounded-md px-4 py-2.5 text-sm min-h-[44px] ${className}`}
        style={{ background: GOLD_CTA }}
        aria-label="Rate this performance"
      >
        Rate this performance
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </a>
    )
  }

  if (variant === "compact") {
    return (
      <a
        href={rateUrl}
        data-rate-performance-id={performanceId}
        className={`${baseClasses} rounded-md px-3 py-2 text-xs sm:text-sm min-h-[40px] shrink-0 ${className}`}
        style={{ background: GOLD_CTA }}
        aria-label="Rate this performance"
      >
        Rate
      </a>
    )
  }

  // Default button variant
  return (
    <a
      href={rateUrl}
      data-rate-performance-id={performanceId}
      className={`${baseClasses} rounded-md px-5 py-3 text-sm min-h-[44px] ${
        fullWidth ? "w-full" : ""
      } ${className}`}
      style={{ background: GOLD_CTA }}
      aria-label="Rate this performance"
    >
      Rate this performance
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </a>
  )
}
