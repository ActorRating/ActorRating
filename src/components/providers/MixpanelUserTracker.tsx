"use client";

import { useEffect, useRef } from "react";
import mixpanel from "mixpanel-browser";
import type { Session } from "next-auth";
import { trackSignUp } from "@/lib/analytics";

type MixpanelUserTrackerProps = {
  user: Session["user"] | null;
  isAuthenticated: boolean;
};

export function MixpanelUserTracker({
  user,
  isAuthenticated,
}: MixpanelUserTrackerProps) {
  const lastIdentifiedRef = useRef<string | null>(null);

  useEffect(() => {
    console.log("[mixpanel] session.user", user);

    if (!isAuthenticated || !user) {
      return;
    }

    const typedUser = user as typeof user & { id?: string };
    const distinctId = typedUser.id || user.email || null;

    if (!distinctId) {
      console.log("[mixpanel] identify skipped: missing user.id and user.email");
      return;
    }

    if (lastIdentifiedRef.current === distinctId) {
      return;
    }
    lastIdentifiedRef.current = distinctId;

    mixpanel.identify(distinctId);
    mixpanel.people.set({
      email: user.email || null,
      name: user.name || null,
    });

    // Track signup at first authenticated session handoff, independent of redirect path.
    // Keep the flag until Ads confirms the conversion hit, so a refresh can retry
    // if gtag.js had not finished loading.
    let pendingSignupMethod: string | null = null;
    try {
      pendingSignupMethod = localStorage.getItem("pending_signup_method");
    } catch {
      pendingSignupMethod = null;
    }
    if (pendingSignupMethod === "google" || pendingSignupMethod === "email") {
      void trackSignUp(pendingSignupMethod)
        .then((sent) => {
          if (!sent) return;
          try {
            localStorage.removeItem("pending_signup_method");
            localStorage.removeItem("signup_analytics_tracked");
          } catch {
            // ignore storage failures in restricted webviews
          }
        })
        .catch(() => {});
    }

    console.log(`Mixpanel identified user: ${distinctId}`);
  }, [isAuthenticated, user]);

  return null;
}
