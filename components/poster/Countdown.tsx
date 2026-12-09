"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

export default function Countdown({ target }: { target: Date }) {
  const [left, setLeft] = useState<ReturnType<typeof parts> | null>(null);

  useEffect(() => {
    const tick = () => setLeft(parts(target.getTime() - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);

  const items: [string, number | undefined][] = [
    ["Days", left?.days],
    ["Hours", left?.hours],
    ["Minutes", left?.minutes],
    ["Seconds", left?.seconds],
  ];

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-4">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-xl border border-[#d9a43c]/50 bg-[#2a0104]/70 px-2 py-3 sm:py-4 text-center shadow-[inset_0_1px_0_rgba(250,225,126,0.25)]">
          <div className="font-poster-serif text-2xl sm:text-4xl font-bold poster-gold-text tabular-nums">{value === undefined ? "--" : String(value).padStart(2, "0")}</div>
          <div className="font-poster-sans text-[10px] sm:text-xs uppercase tracking-[0.15em] text-[#f3e2c7]/80 mt-1">{label}</div>
        </div>
      ))}
    </div>
  );
}
