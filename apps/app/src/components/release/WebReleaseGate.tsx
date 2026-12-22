"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getWebAppMode, isWebWaitlistMode } from "@/lib/release";
import { getSession } from "@/lib/session";

const WAITLIST_WEB_ROUTES = new Set([
  "/",
  "/signin",
  "/waitlist",
  "/safety",
  "/terms",
  "/privacy",
]);

/**
 * Prevent a verified web user from bypassing the pre-launch waitlist with a
 * direct app URL. Native Capacitor shells always retain the complete product.
 */
export function WebReleaseGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const restricted =
    getWebAppMode() === "waitlist" && !WAITLIST_WEB_ROUTES.has(pathname);

  useEffect(() => {
    if (restricted && isWebWaitlistMode() && getSession()) {
      window.location.replace("/waitlist");
    } else {
      setReady(true);
    }
  }, [restricted, pathname]);

  // Do not mount private screens (and start their requests) while redirecting.
  if (restricted && (!ready || (isWebWaitlistMode() && getSession())))
    return null;
  return children;
}
