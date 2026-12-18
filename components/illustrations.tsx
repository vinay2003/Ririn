import React from "react";

export function YellowHeartSvg({
  className = "h-6 w-6",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 27.2C15.5 27.2 4.5 20.4 4.5 12.1C4.5 8.1 7.6 5.2 11.1 5.2C13.4 5.2 15 6.4 16 8C17 6.4 18.6 5.2 20.9 5.2C24.4 5.2 27.5 8.1 27.5 12.1C27.5 20.4 16.5 27.2 16 27.2Z"
        fill="#EAB848"
        stroke="#B88224"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M9.8 10.5C10.5 9.1 11.9 8.5 13 8.8"
        stroke="#FFF6DF"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

export function HeroEnvelopeSvg({
  className = "w-32 h-24",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
      <rect
        x="14"
        y="24"
        width="112"
        height="64"
        rx="12"
        fill="#F3E5D8"
        stroke="#D49B35"
        strokeWidth="2"
      />
      <path
        d="M18 28L70 62L122 28"
        fill="#EAD8C6"
        stroke="#D49B35"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 84L56 54M122 84L84 54"
        stroke="#D49B35"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="70" cy="59" r="11" fill="#D49B35" />
      <path
        d="M70 64.5C70 64.5 64 60.5 64 56.8C64 54.8 65.5 53.5 67.3 53.5C68.5 53.5 69.5 54.2 70 55.1C70.5 54.2 71.5 53.5 72.7 53.5C74.5 53.5 76 54.8 76 56.8C76 60.5 70 64.5 70 64.5Z"
        fill="#FFF8E8"
      />
      <circle cx="29" cy="14" r="2.2" fill="#D49B35" opacity="0.7" />
      <circle cx="114" cy="17" r="3" fill="#EAB848" opacity="0.65" />
      <circle cx="96" cy="9" r="1.8" fill="#D49B35" opacity="0.55" />
    </svg>
  );
}

export function BeachSunsetSvg({
  className = "w-full h-36",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 240 130" fill="none" className={className} aria-hidden="true">
      <rect width="240" height="130" rx="18" fill="#F8ECE0" />
      <circle cx="120" cy="64" r="28" fill="#E8BE67" opacity="0.55" />
      <circle cx="120" cy="64" r="19" fill="#D49B35" opacity="0.78" />
      <path
        d="M0 78C30 70 58 84 90 78C122 72 152 84 185 77C208 72 225 75 240 78V130H0V78Z"
        fill="#E9CDB2"
      />
      <path
        d="M0 94C38 86 72 102 114 94C156 86 196 100 240 92V130H0V94Z"
        fill="#DDB892"
        opacity="0.72"
      />
      <path
        d="M28 106C56 102 82 109 112 105"
        stroke="#FFF8ED"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.75"
      />
      <path
        d="M136 109C162 105 186 112 214 108"
        stroke="#FFF8ED"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M78 40C82 36 86 38 88 41C90 38 94 36 98 40"
        stroke="#8B7261"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M148 34C151 31 154 32 156 35C158 32 161 31 164 34"
        stroke="#8B7261"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function WarmHugSvg({
  className = "w-full h-36",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 240 130" fill="none" className={className} aria-hidden="true">
      <rect width="240" height="130" rx="18" fill="#F8ECE0" />
      <circle cx="120" cy="66" r="42" fill="#E8BE67" opacity="0.22" />
      <circle cx="120" cy="66" r="28" fill="#E8BE67" opacity="0.32" />
      <path
        d="M84 82C84 62 96 52 109 52C116 52 120 56 120 56C120 56 124 52 131 52C144 52 156 62 156 82"
        stroke="#B88224"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="#F3E5D8"
      />
      <path
        d="M90 88C101 98 139 98 150 88"
        stroke="#D49B35"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M120 79C120 79 109 72 109 64.5C109 61 111.7 58.5 115 58.5C117.3 58.5 119 59.8 120 61.4C121 59.8 122.7 58.5 125 58.5C128.3 58.5 131 61 131 64.5C131 72 120 79 120 79Z"
        fill="#EAB848"
        stroke="#B88224"
        strokeWidth="1.2"
      />
      <circle cx="70" cy="40" r="3" fill="#D49B35" opacity="0.55" />
      <circle cx="172" cy="46" r="2.5" fill="#D49B35" opacity="0.6" />
      <circle cx="155" cy="28" r="2" fill="#EAB848" opacity="0.7" />
    </svg>
  );
}

export function RingsSvg({
  className = "w-full h-36",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 240 130" fill="none" className={className} aria-hidden="true">
      <rect width="240" height="130" rx="18" fill="#F8ECE0" />
      <circle cx="120" cy="68" r="44" fill="#EAB848" opacity="0.16" />
      <circle
        cx="103"
        cy="70"
        r="24"
        stroke="#D49B35"
        strokeWidth="5.5"
        fill="none"
      />
      <circle
        cx="137"
        cy="70"
        r="24"
        stroke="#B88224"
        strokeWidth="5.5"
        fill="none"
      />
      <path
        d="M120 34L124.5 41L132 42L126.5 47L127.8 54L120 50L112.2 54L113.5 47L108 42L115.5 41L120 34Z"
        fill="#F2C867"
        stroke="#B88224"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M120 22V28M104 28L108 32M136 28L132 32"
        stroke="#D49B35"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CinemaTicketsSvg({
  className = "w-full h-36",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 240 130" fill="none" className={className} aria-hidden="true">
      <rect width="240" height="130" rx="18" fill="#F8ECE0" />
      <g transform="rotate(-7 110 65)">
        <rect
          x="52"
          y="40"
          width="112"
          height="52"
          rx="10"
          fill="#EAD8C6"
          stroke="#B88224"
          strokeWidth="2"
        />
        <line
          x1="86"
          y1="40"
          x2="86"
          y2="92"
          stroke="#B88224"
          strokeDasharray="4 4"
          strokeWidth="1.6"
        />
        <circle cx="69" cy="66" r="7" fill="#D49B35" opacity="0.55" />
      </g>
      <g transform="rotate(6 130 68)">
        <rect
          x="76"
          y="44"
          width="114"
          height="54"
          rx="10"
          fill="#FFF8EC"
          stroke="#D49B35"
          strokeWidth="2"
        />
        <line
          x1="112"
          y1="44"
          x2="112"
          y2="98"
          stroke="#D49B35"
          strokeDasharray="4 4"
          strokeWidth="1.6"
        />
        <path
          d="M150 77C150 77 141 71 141 64.5C141 61.5 143.4 59.5 146 59.5C147.8 59.5 149.2 60.5 150 61.8C150.8 60.5 152.2 59.5 154 59.5C156.6 59.5 159 61.5 159 64.5C159 71 150 77 150 77Z"
          fill="#EAB848"
        />
        <text
          x="94"
          y="75"
          textAnchor="middle"
          fill="#6B5B50"
          fontSize="10"
          fontWeight="600"
        >
          02
        </text>
      </g>
    </svg>
  );
}

export function MilestoneIconSvg({
  type,
  className = "h-10 w-10",
}: {
  type: "honest_opening" | "morning_vcall" | "simple_warmth" | "movie_date";
  className?: string;
}) {
  if (type === "honest_opening") {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <rect x="6" y="13" width="36" height="24" rx="6" fill="#F3E5D8" stroke="#D49B35" strokeWidth="1.8" />
        <path d="M8 15L24 27L40 15" stroke="#D49B35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 31C24 31 19 27.6 19 24.4C19 22.8 20.3 21.6 21.8 21.6C22.8 21.6 23.6 22.2 24 23C24.4 22.2 25.2 21.6 26.2 21.6C27.7 21.6 29 22.8 29 24.4C29 27.6 24 31 24 31Z" fill="#EAB848" />
      </svg>
    );
  }
  if (type === "morning_vcall") {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="10" fill="#EAB848" opacity="0.85" />
        <path d="M24 7V11M24 37V41M7 24H11M37 24H41M12 12L15 15M33 33L36 36M36 12L33 15M15 33L12 36" stroke="#B88224" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="24" r="5.5" fill="#FFF7E2" />
      </svg>
    );
  }
  if (type === "simple_warmth") {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M11 22H31V30C31 35 27 38 21 38C15 38 11 35 11 30V22Z" fill="#F3E5D8" stroke="#B88224" strokeWidth="1.8" />
        <path d="M31 24H34C36.8 24 38.5 25.7 38.5 28C38.5 30.3 36.8 32 34 32H31" stroke="#B88224" strokeWidth="1.8" />
        <path d="M17 17C17 14 19 13 19 11M23 17C23 14 25 13 25 11" stroke="#D49B35" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="9" y1="39" x2="34" y2="39" stroke="#B88224" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="8" y="14" width="32" height="20" rx="5" fill="#F3E5D8" stroke="#D49B35" strokeWidth="1.8" />
      <line x1="18" y1="14" x2="18" y2="34" stroke="#D49B35" strokeDasharray="3 3" strokeWidth="1.6" />
      <path d="M29 29C29 29 24 25.8 24 22.8C24 21.2 25.3 20 26.8 20C27.8 20 28.6 20.6 29 21.4C29.4 20.6 30.2 20 31.2 20C32.7 20 34 21.2 34 22.8C34 25.8 29 29 29 29Z" fill="#EAB848" />
    </svg>
  );
}
