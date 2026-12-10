"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const KEY = "rk_vid";

function visitorId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** Set in the admin panel so the owner's own browsing isn't counted. */
export const ADMIN_FLAG = "rk_is_admin";

/** Counts one view per page navigation. Honours Do Not Track; skips the admin's browser. */
export function VisitTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || navigator.doNotTrack === "1") return;
    try {
      if (localStorage.getItem(ADMIN_FLAG)) return;
    } catch {}
    const body = JSON.stringify({ path: pathname, vid: visitorId() });
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/track", blob)) {
      fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
    }
  }, [pathname]);
  return null;
}
