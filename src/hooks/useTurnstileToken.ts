"use client"

import { useCallback, useEffect, useRef } from "react"

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string
          callback: (token: string) => void
          "expired-callback"?: () => void
          "error-callback"?: () => void
          theme?: "light" | "dark" | "auto"
          size?: "normal" | "compact" | "invisible"
        },
      ) => string
      reset: (widgetId?: string) => void
      remove: (widgetId?: string) => void
    }
  }
}

const SCRIPT_ID = "cf-turnstile-script"
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true })
      existing.addEventListener("error", () => reject(new Error("Turnstile script failed")), {
        once: true,
      })
    })
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.id = SCRIPT_ID
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Turnstile script failed"))
    document.head.appendChild(script)
  })
}

/**
 * Hook to get Turnstile token for invisible/managed widget mode.
 * Returns a function that can be called to get a token when needed.
 */
export function useTurnstileToken() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? ""
  const widgetIdRef = useRef<string | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!siteKey) {
      return
    }

    // Create invisible container
    if (!containerRef.current) {
      containerRef.current = document.createElement("div")
      containerRef.current.style.display = "none"
      document.body.appendChild(containerRef.current)
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          /* ignore */
        }
      }
      if (containerRef.current && containerRef.current.parentNode) {
        containerRef.current.parentNode.removeChild(containerRef.current)
      }
      widgetIdRef.current = null
      containerRef.current = null
    }
  }, [siteKey])

  const getTurnstileToken = useCallback(async (): Promise<string> => {
    if (!siteKey) {
      // Dev / unset — server can skip verification
      return "dev-turnstile-bypass"
    }

    try {
      await loadTurnstileScript()

      return new Promise((resolve, reject) => {
        if (!window.turnstile || !containerRef.current) {
          reject(new Error("Turnstile not available"))
          return
        }

        // Reset existing widget if any
        if (widgetIdRef.current) {
          try {
            window.turnstile.reset(widgetIdRef.current)
          } catch {
            /* ignore */
          }
        }

        try {
          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            theme: "dark",
            size: "invisible",
            callback: (token) => resolve(token),
            "expired-callback": () => reject(new Error("Turnstile token expired")),
            "error-callback": () => reject(new Error("Turnstile verification failed")),
          })
        } catch (err) {
          reject(err)
        }
      })
    } catch (err) {
      throw new Error("Failed to load Turnstile")
    }
  }, [siteKey])

  return { getTurnstileToken }
}
