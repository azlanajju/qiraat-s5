// Poster-style page backdrop: glowing sky, mosque skyline and sparkles.
// Sits behind page content (absolute, z-0). The arabesque side pattern comes from `.islamic-pattern`.

const SPARKLES = [
  [6, 12], [14, 30], [9, 52], [4, 70], [12, 86], [22, 8], [30, 18],
  [94, 10], [86, 26], [91, 48], [96, 66], [88, 82], [76, 6], [68, 16],
  [40, 4], [58, 6], [50, 14], [18, 64], [82, 58], [3, 40], [97, 34],
];

function Minaret({ x, h, w = 14 }: { x: number; h: number; w?: number }) {
  const base = 300;
  const top = base - h;
  return (
    <g>
      <rect x={x - w / 2} y={top + 30} width={w} height={h - 30} />
      <rect x={x - w / 2 - 4} y={top + 52} width={w + 8} height={6} />
      <rect x={x - w / 2 - 3} y={top + 110} width={w + 6} height={5} />
      <path d={`M${x - w / 2} ${top + 32} Q${x} ${top - 6} ${x + w / 2} ${top + 32} Z`} />
      <rect x={x - 1} y={top - 18} width={2} height={14} />
    </g>
  );
}

function Dome({ x, r, base }: { x: number; r: number; base: number }) {
  return (
    <g>
      <rect x={x - r} y={base} width={r * 2} height={300 - base} />
      <path d={`M${x - r} ${base} C${x - r} ${base - r * 1.1} ${x - r * 0.2} ${base - r * 1.2} ${x} ${base - r * 1.55} C${x + r * 0.2} ${base - r * 1.2} ${x + r} ${base - r * 1.1} ${x + r} ${base} Z`} />
      <rect x={x - 1} y={base - r * 1.55 - 14} width={2} height={14} />
    </g>
  );
}

export default function PosterBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {/* Mosque skyline across the top */}
      <svg className="absolute left-0 right-0 top-0 w-full h-[220px] sm:h-[300px] md:h-[380px]" viewBox="0 0 1400 300" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="skyline-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3a0206" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#3a0206" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="url(#skyline-fade)">
          <Minaret x={70} h={250} />
          <Dome x={150} r={55} base={200} />
          <Minaret x={230} h={210} w={12} />
          <Dome x={300} r={38} base={215} />
          <Minaret x={360} h={270} />
          <Dome x={1040} r={38} base={215} />
          <Minaret x={1100} h={270} />
          <Dome x={1180} r={55} base={200} />
          <Minaret x={1260} h={210} w={12} />
          <Dome x={1320} r={38} base={215} />
          <Minaret x={1380} h={250} />
        </g>
      </svg>

      {/* Sparkles */}
      {SPARKLES.map(([left, top], i) => (
        <span key={i} className="poster-sparkle" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${(i % 7) * 0.5}s` }} />
      ))}
    </div>
  );
}
