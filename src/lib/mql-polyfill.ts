/**
 * Older WKWebView / Safari < 14 expose MediaQueryList.addListener but not
 * addEventListener. Framer Motion calls addEventListener during setup —
 * import this module before `framer-motion` in client entry points.
 */
export function applyMediaQueryListAddEventListenerPolyfill(): void {
  if (typeof window === "undefined") return
  try {
    const proto = window.MediaQueryList && window.MediaQueryList.prototype
    if (!proto || typeof proto.addEventListener === "function") return
    const legacy = proto as MediaQueryList & {
      addListener?: (listener: (ev: MediaQueryListEvent) => void) => void
      removeListener?: (listener: (ev: MediaQueryListEvent) => void) => void
    }
    if (typeof legacy.addListener !== "function") return
    proto.addEventListener = function (
      this: MediaQueryList,
      type: string,
      listener: EventListenerOrEventListenerObject,
    ) {
      if (type === "change") {
        legacy.addListener!.call(
          this,
          listener as (ev: MediaQueryListEvent) => void,
        )
      }
    }
    proto.removeEventListener = function (
      this: MediaQueryList,
      type: string,
      listener: EventListenerOrEventListenerObject,
    ) {
      if (type === "change") {
        legacy.removeListener!.call(
          this,
          listener as (ev: MediaQueryListEvent) => void,
        )
      }
    }
  } catch {
    // ignore
  }
}

applyMediaQueryListAddEventListenerPolyfill()
