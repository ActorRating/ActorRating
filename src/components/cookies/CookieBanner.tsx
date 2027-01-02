"use client";
import { useCookieConsentContext } from "@/components/providers/CookieConsentProvider";

export function CookieBanner() {
  const { showBanner, acceptAll, rejectAll, openSettings } =
    useCookieConsentContext();
  if (!showBanner) return null;
  return (
    <aside className="ar-cookie" aria-label="Cookie preferences">
      <p>
        We use cookies to enhance your experience.{" "}
        <button type="button" onClick={openSettings}>
          Learn more
        </button>
      </p>
      <div>
        <button type="button" onClick={rejectAll} className="ar-outline">
          Reject
        </button>
        <button type="button" onClick={acceptAll} className="ar-gold">
          Accept
        </button>
      </div>
    </aside>
  );
}
