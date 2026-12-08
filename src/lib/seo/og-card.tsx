/**
 * Shared 1200×630 Open Graph card for public page templates.
 * Always branded ActorRating — never a bare TMDB poster.
 */

import React from "react"

export const OG_WIDTH = 1200
export const OG_HEIGHT = 630

export type OgCardProps = {
  eyebrow?: string
  title: string
  subtitle?: string
  /** Community score out of 10, when a real signed-in sample exists. */
  score10?: number | null
  ratingCount?: number | null
  /** When set (e.g. list OG), shown instead of a performance score. */
  metaLine?: string | null
  footer?: string
}

export function OgCard({
  eyebrow = "ActorRating",
  title,
  subtitle,
  score10,
  ratingCount,
  metaLine,
  footer = "actorrating.com",
}: OgCardProps) {
  const showScore =
    !metaLine &&
    typeof score10 === "number" &&
    Number.isFinite(score10) &&
    typeof ratingCount === "number" &&
    ratingCount > 0

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#000000",
        padding: "56px 64px",
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            display: "flex",
            color: "#FFD700",
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 4,
            textTransform: "uppercase",
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            display: "flex",
            color: "#FFFFFF",
            fontSize: title.length > 48 ? 52 : 64,
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: -1,
            maxWidth: 900,
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div
            style={{
              display: "flex",
              color: "rgba(255,255,255,0.72)",
              fontSize: 30,
              fontWeight: 500,
              maxWidth: 920,
              lineHeight: 1.35,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        {metaLine ? (
          <div
            style={{
              display: "flex",
              color: "rgba(255,255,255,0.72)",
              fontSize: 28,
              fontWeight: 500,
              maxWidth: 780,
              lineHeight: 1.35,
            }}
          >
            {metaLine}
          </div>
        ) : showScore ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div
              style={{
                display: "flex",
                color: "#FFE55C",
                fontSize: 72,
                fontWeight: 800,
                letterSpacing: -2,
                lineHeight: 1,
              }}
            >
              {score10!.toFixed(1)}
              <span
                style={{
                  display: "flex",
                  color: "rgba(255,255,255,0.55)",
                  fontSize: 32,
                  fontWeight: 600,
                  marginLeft: 10,
                  marginTop: 28,
                }}
              >
                / 10
              </span>
            </div>
            <div
              style={{
                display: "flex",
                color: "rgba(255,255,255,0.65)",
                fontSize: 26,
                fontWeight: 500,
              }}
            >
              Community · {ratingCount}{" "}
              {ratingCount === 1 ? "signed-in rating" : "signed-in ratings"}
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              color: "rgba(255,255,255,0.55)",
              fontSize: 26,
              fontWeight: 500,
            }}
          >
            Rate the acting, not just the movie
          </div>
        )}
        <div
          style={{
            display: "flex",
            color: "#FFD700",
            fontSize: 26,
            fontWeight: 600,
            opacity: 0.85,
          }}
        >
          {footer}
        </div>
      </div>
    </div>
  )
}
