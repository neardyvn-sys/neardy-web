"use client";

import { useEffect, type CSSProperties } from "react";
import { XMAS_ENABLED } from "@/lib/seasonal";

const FLAKES = Array.from({ length: 36 }, (_, i) => {
  const left = ((i * 17) % 100) + (i % 7) * 0.3;
  const delay = (i * 0.37) % 8;
  const duration = 10 + (i % 9) * 1.1;
  const size = 3 + (i % 5);
  const drift = (i % 2 === 0 ? 1 : -1) * (12 + (i % 6) * 4);
  const opacity = 0.35 + (i % 5) * 0.1;
  return { left, delay, duration, size, drift, opacity };
});

export default function ChristmasEffects() {
  useEffect(() => {
    if (!XMAS_ENABLED) return;
    document.documentElement.dataset.xmas = "1";
    return () => {
      delete document.documentElement.dataset.xmas;
    };
  }, []);

  if (!XMAS_ENABLED) return null;

  return (
    <div className="xmas-snow" aria-hidden>
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="xmas-flake"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDelay: `${f.delay}s`,
              animationDuration: `${f.duration}s`,
              "--xmas-drift": `${f.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
