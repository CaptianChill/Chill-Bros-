/**
 * Visual pieces taken from the Chill Pros Texas logo: the black Texas
 * silhouette with a white star and neon-blue rim, and icicles hanging off edges.
 */

// Texas outline on a 100 x 100 box (panhandle top-left, Gulf coast bottom-right).
const TEXAS_PATH =
  "M18 2 L40 2 L40 33 Q52 36 62 39 L80 40 Q90 42 95 47 L97 60 L99 70 Q95 76 88 80 L80 86 Q74 90 71 97 L69 100 Q62 98 58 92 L52 84 Q47 77 42 73 Q37 69 32 71 L27 67 Q22 60 16 56 L9 52 Q4 49 1 44 L18 44 Z";

export function TexasStar({ className = "", glow = true }: { className?: string; glow?: boolean }) {
  return (
    <svg viewBox="-4 -4 108 108" className={className} aria-hidden="true">
      <defs>
        <filter id="tx-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient id="tx-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A1424" />
          <stop offset="1" stopColor="#020407" />
        </linearGradient>
      </defs>
      <path d={TEXAS_PATH} fill="url(#tx-fill)" stroke="#1E90FF" strokeWidth="2.2" strokeLinejoin="round" filter={glow ? "url(#tx-glow)" : undefined} />
      <path d={TEXAS_PATH} fill="none" stroke="#BFE3FF" strokeWidth="0.6" strokeLinejoin="round" opacity="0.8" />
      <polygon points="63,74 65.4,80.6 72.4,80.8 66.8,85 68.9,91.7 63,87.7 57.1,91.7 59.2,85 53.6,80.8 60.6,80.6" fill="#FFFFFF" />
    </svg>
  );
}

/** A row of icicles to hang under a header, banner or section edge. */
export function Icicles({ className = "", seed = 1 }: { className?: string; seed?: number }) {
  // Deterministic "random" lengths so server and client render the same.
  const drops = Array.from({ length: 48 }, (_, i) => {
    const n = Math.sin((i + 1) * 12.9898 * seed) * 43758.5453;
    const r = n - Math.floor(n);
    return { x: i * 25 + 4 + r * 8, w: 6 + r * 8, h: 10 + r * (i % 5 === 0 ? 46 : 24) };
  });
  return (
    <svg viewBox="0 0 1200 64" preserveAspectRatio="none" className={`pointer-events-none block w-full ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`ice-drop-${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EAF6FF" />
          <stop offset="0.45" stopColor="#9CCBFF" />
          <stop offset="1" stopColor="#1E90FF" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1200" height="5" fill={`url(#ice-drop-${seed})`} />
      {drops.map((d) => (
        <path
          key={d.x}
          d={`M${d.x} 3 L${d.x + d.w} 3 L${d.x + d.w * 0.55} ${3 + d.h} Q${d.x + d.w * 0.5} ${5 + d.h} ${d.x + d.w * 0.45} ${3 + d.h} Z`}
          fill={`url(#ice-drop-${seed})`}
          stroke="#05070A"
          strokeWidth="0.8"
        />
      ))}
    </svg>
  );
}
