"use client";

import { currentSrc } from "@/lib/referral";
import { useEffect, useRef } from "react";

/** Records one visit to this page (see /api/track). Renders nothing. */
export function usePageVisit(page: "home" | "register") {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return; // React dev mode runs effects twice
    sent.current = true;
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page, src: currentSrc() }),
      keepalive: true,
    }).catch(() => {});
  }, [page]);
}

export default function PageVisitTracker({ page }: { page: "home" | "register" }) {
  usePageVisit(page);
  return null;
}
