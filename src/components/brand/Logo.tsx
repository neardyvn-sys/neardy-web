"use client";

import { XMAS_ENABLED } from "@/lib/seasonal";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
  className?: string;
}

export default function Logo({ size = "md", onClick, className = "" }: LogoProps) {
  const dotSize = size === "lg" ? "w-4 h-4" : size === "md" ? "w-3 h-3" : "w-2.5 h-2.5";
  const ringBase = size === "lg" ? "w-10 h-10" : size === "md" ? "w-8 h-8" : "w-6 h-6";
  const textSize = size === "lg" ? "text-3xl" : size === "md" ? "text-xl" : "text-base";
  const hatW = size === "lg" ? 18 : size === "md" ? 14 : 11;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onClick) {
      onClick();
    } else if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`flex items-center gap-2 cursor-pointer select-none transition-all hover:opacity-90 active:scale-95 text-left border-none bg-transparent p-0 ${className}`}
      title="Tải lại trang"
      aria-label="Tải lại trang"
    >
      <div className={`relative ${ringBase} flex items-center justify-center`}>
        <div
          className="ping-ring-1 absolute inset-0 rounded-full"
          style={{ backgroundColor: "rgba(108,99,255,0.25)" }}
        />
        <div
          className="ping-ring-2 absolute inset-0 rounded-full"
          style={{ backgroundColor: "rgba(108,99,255,0.15)" }}
        />
        <div
          className={`pulse-dot relative z-10 ${dotSize} rounded-full`}
          style={{
            backgroundColor: XMAS_ENABLED ? "#e11d48" : "var(--neardy-primary)",
            boxShadow: XMAS_ENABLED ? "0 0 10px rgba(225,29,72,0.45)" : undefined,
          }}
        />
        {XMAS_ENABLED ? (
          <span className="xmas-logo-hat absolute z-20 pointer-events-none" aria-hidden>
            <svg width={hatW} height={hatW} viewBox="0 0 24 24" fill="none">
              <path d="M4 16c2-7 7-11 12-11 1.5 0 3 .4 4 1.2L12 14 4 16z" fill="#e11d48" />
              <path d="M16 5.2c1.2-.2 2.6.2 3.6 1.1L18.2 9c-.8-.6-1.8-.9-2.8-.7L16 5.2z" fill="#e11d48" />
              <circle cx="19.2" cy="5.6" r="2.1" fill="#f8fafc" />
              <rect x="3" y="15.2" width="14.5" height="3.2" rx="1.6" fill="#f8fafc" />
            </svg>
          </span>
        ) : null}
      </div>
      <span className={`${textSize} font-extrabold tracking-tight`} style={{ color: "var(--neardy-fg)" }}>
        near
        <span style={{ color: XMAS_ENABLED ? "#e11d48" : "var(--neardy-primary)" }}>dy</span>
        {XMAS_ENABLED ? <span className="xmas-logo-sparkle">✦</span> : null}
      </span>
    </button>
  );
}
