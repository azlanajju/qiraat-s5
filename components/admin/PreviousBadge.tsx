"use client";

import type { PreviousMatch } from "@/lib/previous-participants";
import { formatStudentId } from "@/lib/utils";
import { History, Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const showDate = (d: string | null) => (d ? `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "not given");

/** "Took part in Season 4" with an info icon. Hover, tap or focus shows last year's record; moving away, scrolling or Escape hides it. */
export function PreviousBadge({ match }: { match?: PreviousMatch | null }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!at) return;
    const close = () => setAt(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [at]);

  if (!match) return null;
  const seasons = [...new Set(match.records.map((r) => r.season))].sort((a, b) => a - b);
  const label = match.sure ? `Took part in Season ${seasons.join(" & ")}` : "Same number as last year";
  // Fixed position, so the table's scroll area can't cut it off.
  const open = () => {
    const r = button.current?.getBoundingClientRect();
    if (r) setAt({ left: Math.max(8, Math.min(r.left, window.innerWidth - 296)), top: r.bottom + 6 });
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={open}
        onKeyDown={(e) => e.key === "Escape" && setAt(null)}
        onMouseEnter={open}
        onMouseLeave={() => setAt(null)}
        onFocus={open}
        onBlur={() => setAt(null)}
        aria-label={`${label}. ${match.reason}.`}
        aria-describedby={at ? "previous-tip" : undefined}
        className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${match.sure ? "border-amber-300 bg-amber-50 text-amber-900" : "border-gray-300 bg-gray-50 text-gray-700"}`}
      >
        <History className="h-3 w-3" aria-hidden />
        {label}
        <Info className="h-3 w-3 opacity-70" aria-hidden />
      </button>
      {at && (
        <div id="previous-tip" role="tooltip" style={{ left: at.left, top: at.top }} className="fixed z-50 w-72 whitespace-normal rounded-lg bg-gray-900 p-3 text-left text-xs font-normal leading-relaxed text-white shadow-xl">
          <p className="font-semibold">{match.reason}.</p>
          {match.records.map((r) => (
            <p key={`${r.season}-${r.oldId}`} className="mt-2 border-t border-white/15 pt-2">
              Season {r.season}, {formatStudentId(r.oldId)}: <strong>{r.name}</strong>
              <br />
              Born {showDate(r.dob)}
              {r.city ? `, ${r.city}` : ""}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
