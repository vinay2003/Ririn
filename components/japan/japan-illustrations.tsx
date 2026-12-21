import React from "react";

export function MountFujiSvg({ className = "h-24 w-40" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Warm golden sun behind Fuji */}
      <circle cx="152" cy="36" r="22" fill="#EAB848" fillOpacity="0.32" />
      <circle cx="152" cy="36" r="14" fill="#F29EA8" fillOpacity="0.55" />
      {/* Soft clouds */}
      <path
        d="M28 52c8-8 24-8 32 0h10c6 0 10 4 10 8H18c0-5 4-8 10-8Z"
        fill="currentColor"
        fillOpacity="0.08"
      />
      {/* Mountain silhouette */}
      <path
        d="M16 106 L88 30 Q110 18 132 30 L204 106 Z"
        fill="#5B5D73"
        fillOpacity="0.72"
      />
      {/* Snow cap */}
      <path
        d="M88 30 Q110 18 132 30 L146 46 L132 42 L120 50 L110 40 L98 49 L86 41 L74 47 Z"
        fill="#FCF9F4"
      />
      {/* Gentle lake ripple */}
      <path
        d="M10 106 H210"
        stroke="#C88F2E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.55"
      />
      <path
        d="M54 113 H166"
        stroke="#D86E88"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.4"
      />
    </svg>
  );
}

export function SakuraBranchSvg({ className = "h-16 w-32" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 72"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 12 C42 20 82 32 146 48"
        stroke="#6B4F43"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M68 26 C84 18 96 14 112 12"
        stroke="#6B4F43"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {[
        [44, 22, 8],
        [76, 30, 9],
        [108, 14, 7],
        [124, 42, 8.5],
        [144, 52, 6.5],
      ].map(([cx, cy, r], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r} fill="#F4B6C2" fillOpacity="0.88" />
          <circle cx={cx} cy={cy} r={r * 0.36} fill="#D86E88" fillOpacity="0.7" />
        </g>
      ))}
    </svg>
  );
}

export function RamenBowlSvg({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      {/* Steam */}
      <path
        d="M24 18c0-4 3-5 3-9M34 16c0-4 3-5 3-9M44 18c0-4 3-5 3-9"
        stroke="#C88F2E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
      {/* Chopsticks */}
      <path
        d="M14 26 L56 16M14 31 L56 21"
        stroke="#6B4F43"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Bowl */}
      <path
        d="M10 34h44c0 12-9 21-22 21S10 46 10 34Z"
        fill="#D86E88"
        fillOpacity="0.82"
      />
      <rect x="20" y="55" width="24" height="4" rx="2" fill="#8E4759" />
      <ellipse cx="32" cy="34" rx="22" ry="5" fill="#F2D094" />
      <ellipse cx="26" cy="33" rx="5" ry="3" fill="#FCF9F4" />
      <circle cx="26" cy="33" r="1.8" fill="#EAB848" />
    </svg>
  );
}
