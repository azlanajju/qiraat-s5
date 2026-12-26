"use client";

import { SEASON } from "@/lib/season";
import { useEffect, useRef } from "react";

const SEEN_KEY = "qs5_closed_notice";

/** Popup on the home page once registration has closed. Shown once per visit (until the browser tab is closed). */
export default function ClosedNotice({ instagram }: { instagram: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SEEN_KEY)) return;
    } catch {
      // Storage blocked: just show it.
    }
    ref.current?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  const onClose = () => {
    document.documentElement.style.overflow = "";
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()} // a tap outside the box
      aria-labelledby="closed-notice-title"
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border-2 border-[#d9a43c] bg-[#3a0206] p-0 text-center shadow-[0_24px_80px_rgba(0,0,0,0.7)] backdrop:bg-black/75"
    >
      <div className="relative px-6 pt-12 pb-8 sm:px-12 sm:pt-14 sm:pb-10">
        <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="absolute right-2 top-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#f3e2c7] hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a43c]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <p className="font-poster-sans text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#f3e2c7]">Registration is now closed</p>
        <h2 id="closed-notice-title" className="font-poster-serif mt-4 text-2xl sm:text-4xl font-bold leading-snug text-white">
          Top {SEASON.finalistCount} finalists to be announced on <span className="poster-gold-text whitespace-nowrap">{SEASON.finalistsAnnouncedLabel}</span>
        </h2>
        <p className="font-poster-sans mt-4 text-base sm:text-lg text-[#f3e2c7] leading-relaxed">
          Thank you to everyone who registered. Each finalist (Top {SEASON.finalistCount}) will receive a special surprise gift and prize.
        </p>
        <p className="font-poster-sans mt-4 text-sm sm:text-base text-[#f3e2c7] leading-relaxed">Follow us on Instagram for the results and further updates.</p>
        <a href={`https://instagram.com/${SEASON.instagram}`} target="_blank" rel="noopener noreferrer" className="poster-gold-button font-poster-sans mt-5 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 sm:px-7 py-3 text-sm sm:text-base">
          {instagram}
          Follow for Updates
        </a>
      </div>
    </dialog>
  );
}
