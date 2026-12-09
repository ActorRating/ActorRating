"use client"

import "@/lib/mql-polyfill"
import { useEffect, useState } from "react"
import { applyMediaQueryListAddEventListenerPolyfill } from "@/lib/mql-polyfill"

/**
 * SSR-safe reduced-motion preference.
 * Defaults to false on the server / first paint, then syncs in useEffect
 * (avoids hydration mismatch). Uses addListener fallback for older WebKit
 * where MediaQueryList.addEventListener is missing.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false)

  useEffect(() => {
    applyMediaQueryListAddEventListenerPolyfill()
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return
    }
    let mq: MediaQueryList
    try {
      mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    } catch {
      return
    }
    const onChange = () => setReduce(!!mq.matches)
    onChange()
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange)
      return () => mq.removeEventListener("change", onChange)
    }
    // Safari < 14 / older WKWebView
    const legacy = mq as MediaQueryList & {
      addListener?: (listener: () => void) => void
      removeListener?: (listener: () => void) => void
    }
    legacy.addListener?.(onChange)
    return () => legacy.removeListener?.(onChange)
  }, [])

  return reduce
}
