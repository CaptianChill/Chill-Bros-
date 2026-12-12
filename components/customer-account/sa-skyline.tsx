/**
 * San Antonio skyline in Chill Pros ice blue: Tower of the Americas, Tower Life,
 * downtown towers, the Alamo's curved parapet and River Walk arches with
 * cypress trees. Pure SVG, so it is crisp on every screen and costs no image load.
 */
export function SanAntonioSkyline({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 360" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sa-sky-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1F6FEB" stopOpacity="0.55" />
          <stop offset="1" stopColor="#0B1A33" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="sa-front-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E2547" />
          <stop offset="1" stopColor="#05070A" />
        </linearGradient>
        <linearGradient id="sa-river" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1F6FEB" stopOpacity="0" />
          <stop offset="0.5" stopColor="#9CCBFF" stopOpacity="0.55" />
          <stop offset="1" stopColor="#1F6FEB" stopOpacity="0" />
        </linearGradient>
        <filter id="sa-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Back row of downtown towers */}
      <g fill="url(#sa-sky-fill)" opacity="0.55">
        <rect x="610" y="150" width="46" height="210" />
        <rect x="662" y="120" width="38" height="240" />
        <polygon points="706,140 744,110 782,140 782,360 706,360" />
        <rect x="790" y="170" width="54" height="190" />
        <rect x="852" y="135" width="34" height="225" />
        <rect x="430" y="190" width="40" height="170" />
        <rect x="476" y="165" width="52" height="195" />
        <rect x="960" y="185" width="48" height="175" />
        <rect x="1016" y="160" width="36" height="200" />
      </g>

      {/* Tower of the Americas: shaft, observation saucer, antenna */}
      <g filter="url(#sa-glow)">
        <path d="M318 360 L326 132 L338 132 L346 360 Z" fill="url(#sa-front-fill)" stroke="#9CCBFF" strokeOpacity="0.7" strokeWidth="1.5" />
        <path d="M296 132 Q332 112 368 132 L362 146 Q332 156 302 146 Z" fill="#0E2547" stroke="#9CCBFF" strokeWidth="2" />
        <path d="M300 120 Q332 102 364 120 L360 132 Q332 140 304 132 Z" fill="#12305C" stroke="#9CCBFF" strokeWidth="1.5" />
        <line x1="332" y1="102" x2="332" y2="44" stroke="#9CCBFF" strokeWidth="2" />
        <circle cx="332" cy="42" r="3" fill="#EAF3FF" />
        <g fill="#9CCBFF" opacity="0.9">
          {[306, 316, 326, 336, 346, 356].map((x) => <rect key={x} x={x} y="137" width="5" height="3" rx="1" />)}
        </g>
      </g>

      {/* Tower Life Building: stepped octagonal tower with pyramid cap */}
      <g fill="url(#sa-front-fill)" stroke="#9CCBFF" strokeOpacity="0.55" strokeWidth="1.2">
        <rect x="520" y="150" width="62" height="210" />
        <rect x="530" y="118" width="42" height="34" />
        <rect x="538" y="96" width="26" height="24" />
        <polygon points="538,96 551,70 564,96" />
        <line x1="551" y1="70" x2="551" y2="54" />
      </g>
      <g fill="#9CCBFF" opacity="0.55">
        {Array.from({ length: 9 }).map((_, r) =>
          [528, 542, 556, 570].map((x) => <rect key={`${r}-${x}`} x={x} y={164 + r * 20} width="6" height="9" />),
        )}
      </g>

      {/* Frost-style tall glass tower */}
      <g fill="url(#sa-front-fill)" stroke="#9CCBFF" strokeOpacity="0.5" strokeWidth="1.2">
        <polygon points="880,360 880,118 914,96 948,118 948,360" />
      </g>
      <g stroke="#9CCBFF" strokeOpacity="0.35" strokeWidth="1">
        {Array.from({ length: 11 }).map((_, i) => <line key={i} x1="884" y1={132 + i * 20} x2="944" y2={132 + i * 20} />)}
      </g>

      {/* The Alamo: curved parapet facade, arched door, columns */}
      <g filter="url(#sa-glow)">
        <path
          d="M90 360 L90 268 L124 268 L124 252 Q150 252 156 236 Q164 212 184 212 Q204 212 212 236 Q218 252 244 252 L244 268 L278 268 L278 360 Z"
          fill="url(#sa-front-fill)" stroke="#9CCBFF" strokeWidth="2"
        />
        <path d="M168 360 L168 312 Q184 290 200 312 L200 360 Z" fill="#05070A" stroke="#9CCBFF" strokeWidth="1.5" />
        <g stroke="#9CCBFF" strokeOpacity="0.7" strokeWidth="2">
          <line x1="140" y1="280" x2="140" y2="360" />
          <line x1="154" y1="280" x2="154" y2="360" />
          <line x1="214" y1="280" x2="214" y2="360" />
          <line x1="228" y1="280" x2="228" y2="360" />
        </g>
        <rect x="142" y="292" width="10" height="16" rx="5" fill="#9CCBFF" opacity="0.35" />
        <rect x="216" y="292" width="10" height="16" rx="5" fill="#9CCBFF" opacity="0.35" />
        <path d="M176 262 Q184 252 192 262 L192 276 L176 276 Z" fill="#9CCBFF" opacity="0.3" />
      </g>

      {/* Right-side towers */}
      <g fill="url(#sa-front-fill)" stroke="#9CCBFF" strokeOpacity="0.45" strokeWidth="1.2">
        <rect x="1060" y="176" width="58" height="184" />
        <rect x="1124" y="210" width="76" height="150" />
        <rect x="740" y="200" width="60" height="160" />
        <rect x="400" y="230" width="50" height="130" />
      </g>

      {/* River Walk: arched footbridge, water shimmer, cypress trees */}
      <path d="M0 336 Q600 322 1200 336 L1200 360 L0 360 Z" fill="#05070A" />
      <rect x="0" y="340" width="1200" height="3" fill="url(#sa-river)" />
      <path d="M640 346 Q700 300 760 346" fill="none" stroke="#9CCBFF" strokeWidth="2.5" strokeOpacity="0.8" />
      <g stroke="#9CCBFF" strokeOpacity="0.5" strokeWidth="1.2">
        {[652, 668, 684, 700, 716, 732, 748].map((x) => <line key={x} x1={x} y1="346" x2={x} y2={346 - (28 - Math.abs(x - 700) * 0.55)} />)}
      </g>
      <g fill="#081425" stroke="#1F6FEB" strokeOpacity="0.6" strokeWidth="1">
        {[[30, 300], [60, 312], [372, 306], [600, 314], [810, 308], [1000, 312], [1170, 304]].map(([x, top]) => (
          <path key={x} d={`M${x} 346 L${x} ${top + 30} Q${x - 16} ${top + 26} ${x - 10} ${top + 10} Q${x - 4} ${top - 6} ${x} ${top} Q${x + 4} ${top - 6} ${x + 10} ${top + 10} Q${x + 16} ${top + 26} ${x} ${top + 30}`} />
        ))}
      </g>

      {/* Frost sparkles */}
      <g fill="#EAF3FF">
        {[[120, 60, 1.6], [250, 30, 1.2], [460, 70, 1.4], [700, 40, 1.8], [820, 80, 1.2], [1000, 50, 1.6], [1120, 90, 1.3], [60, 140, 1], [980, 130, 1], [400, 120, 1.1]].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} opacity="0.8" />
        ))}
      </g>
    </svg>
  );
}
