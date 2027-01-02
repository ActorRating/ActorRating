"use client";

import {
  createContext,
  useContext,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

const SiteKey = createContext("");
export function TurnstileSiteKeyProvider({
  siteKey,
  children,
}: {
  siteKey?: string;
  children: ReactNode;
}) {
  return (
    <SiteKey.Provider value={siteKey?.trim() ?? ""}>
      {children}
    </SiteKey.Provider>
  );
}

export function useTurnstileSiteKey() {
  const runtimeKey = useContext(SiteKey);
  return runtimeKey || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "invisible";
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const SCRIPT_ID = "cf-turnstile-script";
const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  const existing = document.getElementById(
    SCRIPT_ID,
  ) as HTMLScriptElement | null;
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Turnstile script failed")),
        {
          once: true,
        },
      );
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Turnstile script failed"));
    document.head.appendChild(script);
  });
}

type Props = {
  onToken: (token: string | null) => void;
  className?: string;
};

/** Cloudflare Turnstile widget for anonymous rating submissions. */
export function TurnstileWidget({ onToken, className }: Props) {
  const siteKey = useTurnstileSiteKey();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!siteKey) {
      onToken(
        process.env.NODE_ENV === "development" ? "dev-turnstile-bypass" : null,
      );
      return;
    }

    let cancelled = false;
    void loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: "dark",
          callback: (token) => onToken(token),
          "expired-callback": () => onToken(null),
          "error-callback": () => onToken(null),
        });
        setReady(true);
      })
      .catch(() => onToken(null));

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          /* ignore */
        }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, onToken]);

  if (!siteKey) {
    if (process.env.NODE_ENV !== "production") return null;
    return (
      <p role="status" className="text-sm text-center text-zinc-300">
        Guest verification is unavailable.{" "}
        <a className="underline" href="/auth/signin">
          Sign in to rate
        </a>
      </p>
    );
  }

  return (
    <div className={className}>
      <div ref={containerRef} className="min-h-[65px]" aria-hidden={!ready} />
    </div>
  );
}
