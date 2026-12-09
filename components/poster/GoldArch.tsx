"use client";

import { useEffect, useId, useRef, useState } from "react";

// Golden onion-dome arch frame from the Season 5 poster.
// The frame is drawn in real pixels from the container size so the bevel stays
// the same thickness at every screen width.

const STROKE = 30; // total frame thickness in px (desktop)

function domeHeight(w: number) {
  return Math.max(130, Math.min(w * 0.3, 360));
}

function archPath(w: number, h: number, s: number, closed: boolean) {
  const D = domeHeight(w);
  const c = w / 2;
  const L = s;
  const R = w - s;
  const peak = s;
  const left = [
    `M${L} ${h}`,
    `V${D}`,
    // shoulder curving inward
    `C${L} ${D - D * 0.2} ${w * 0.05} ${D - D * 0.3} ${w * 0.12} ${D - D * 0.33}`,
    // small cusp
    `C${w * 0.17} ${D - D * 0.36} ${w * 0.19} ${D - D * 0.5} ${w * 0.23} ${D - D * 0.56}`,
    // sweep up to the pointed peak
    `C${w * 0.33} ${D - D * 0.66} ${w * 0.45} ${D - D * 0.78} ${c} ${peak}`,
  ];
  const right = [
    `C${w * 0.55} ${D - D * 0.78} ${w * 0.67} ${D - D * 0.66} ${w * 0.77} ${D - D * 0.56}`,
    `C${w * 0.81} ${D - D * 0.5} ${w * 0.83} ${D - D * 0.36} ${w * 0.88} ${D - D * 0.33}`,
    `C${w * 0.95} ${D - D * 0.3} ${R} ${D - D * 0.2} ${R} ${D}`,
    `V${h}`,
  ];
  return [...left, ...right, closed ? "Z" : ""].join(" ");
}

export default function GoldArch({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const uid = useId().replace(/:/g, "");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      // border-box size: the frame must cover the padding too
      setSize({ w: el.offsetWidth, h: el.offsetHeight });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stroke = size && size.w < 500 ? 18 : STROKE;
  const s = stroke / 2;
  const padTop = size ? domeHeight(size.w) * 0.62 : undefined;

  return (
    <div ref={ref} className={`relative ${className}`} style={{ paddingTop: padTop ?? "clamp(90px, 19vw, 230px)" }}>
      {size && (
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={size.w} height={size.h} style={{ filter: "drop-shadow(0 0 22px rgba(255, 170, 60, 0.35))" }}>
          <defs>
            <radialGradient id={`fill-${uid}`} cx="50%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#6a020c" />
              <stop offset="55%" stopColor="#4a0208" />
              <stop offset="100%" stopColor="#340106" />
            </radialGradient>
            <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff1b0" />
              <stop offset="25%" stopColor="#e9b950" />
              <stop offset="50%" stopColor="#fae17e" />
              <stop offset="75%" stopColor="#c08a2a" />
              <stop offset="100%" stopColor="#f3d27a" />
            </linearGradient>
          </defs>
          <path d={archPath(size.w, size.h, s, true)} fill={`url(#fill-${uid})`} />
          <path d={archPath(size.w, size.h, s, false)} fill="none" stroke="#4a2604" strokeWidth={stroke} strokeLinejoin="miter" />
          <path d={archPath(size.w, size.h, s, false)} fill="none" stroke={`url(#gold-${uid})`} strokeWidth={stroke - 6} strokeLinejoin="miter" />
          <path d={archPath(size.w, size.h, s, false)} fill="none" stroke="#9a6318" strokeWidth={stroke * 0.45} strokeLinejoin="miter" opacity="0.55" />
          <path d={archPath(size.w, size.h, s, false)} fill="none" stroke="#fff4c2" strokeWidth={Math.max(2, stroke * 0.12)} strokeLinejoin="miter" opacity="0.9" />
        </svg>
      )}
      <div className="relative" style={{ paddingLeft: stroke + 8, paddingRight: stroke + 8 }}>
        {children}
      </div>
    </div>
  );
}
