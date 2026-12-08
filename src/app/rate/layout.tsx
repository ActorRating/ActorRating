import type { Metadata } from "next"
import { geistMono } from "@/lib/fonts-mono"

/**
 * Do not force-dynamic the whole /rate tree — pair pages need ISR + short
 * s-maxage for anonymous HTML. The /rate index opts into dynamic on its page.
 */
export const metadata: Metadata = {
  title: "Rate Acting Performances",
  description:
    "Rate acting performances with a quick score or five criteria. Share your take and contribute to community rankings.",
}

export default function RateLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className={geistMono.variable}>{children}</div>
}
