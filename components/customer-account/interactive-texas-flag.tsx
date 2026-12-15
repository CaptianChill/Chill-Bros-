"use client";

import { useEffect, useId, useState } from "react";

/** Fixed pole, moving cloth; pointer, keyboard and touch can create a gust. */
export function InteractiveTexasFlag() {
  const id = useId().replace(/:/g, "");
  const [reducedMotion, setReducedMotion] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [gust, setGust] = useState(0);
  const [burst, setBurst] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!gust) return;
    const timer = window.setTimeout(() => setBurst(false), 1800);
    return () => window.clearTimeout(timer);
  }, [gust]);

  const windy = hovered || burst;
  return (
    <button
      type="button"
      aria-label="Make the Texas flag wave"
      title="Hover or tap to catch the wind"
      className="cp-wind-flag mx-auto block w-32 rounded-xl sm:w-40 lg:w-full"
      data-windy={windy}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onClick={() => { setBurst(true); setGust((value) => value + 1); }}
    >
      <svg viewBox="0 0 800 743" className="block h-auto w-full overflow-visible" aria-hidden="true">
        <defs>
          <clipPath id={`${id}-pole`}><rect x="0" y="0" width="108" height="743" /></clipPath>
          <clipPath id={`${id}-cloth`}><rect x="108" y="0" width="692" height="743" /></clipPath>
          <filter id={`${id}-wind`} x="-5%" y="-8%" width="110%" height="116%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.035" numOctaves="1" seed="8" result="wind">
              {!reducedMotion && <animate attributeName="baseFrequency" values="0.014 0.035;0.018 0.045;0.014 0.035" dur={windy ? "0.65s" : "2.8s"} repeatCount="indefinite" />}
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="wind" scale={reducedMotion ? 0 : windy ? 15 : 6} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <image href="/brand/texas-flag.webp" width="800" height="743" clipPath={`url(#${id}-pole)`} />
        <g clipPath={`url(#${id}-cloth)`}>
          <g className="cp-flag-cloth" filter={`url(#${id}-wind)`}>
            <image href="/brand/texas-flag.webp" width="800" height="743" />
          </g>
        </g>
      </svg>
    </button>
  );
}
