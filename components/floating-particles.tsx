import React from "react";

const PARTICLES = [
  { left: "7%", top: "78%", size: 6, duration: "15s", delay: "0s", drift: "16px" },
  { left: "16%", top: "42%", size: 4, duration: "19s", delay: "2s", drift: "-14px" },
  { left: "24%", top: "86%", size: 5, duration: "16s", delay: "4s", drift: "22px" },
  { left: "34%", top: "55%", size: 7, duration: "21s", delay: "1s", drift: "-18px" },
  { left: "48%", top: "72%", size: 4, duration: "17s", delay: "5s", drift: "14px" },
  { left: "61%", top: "38%", size: 6, duration: "20s", delay: "3s", drift: "-20px" },
  { left: "73%", top: "84%", size: 5, duration: "14s", delay: "6s", drift: "18px" },
  { left: "82%", top: "52%", size: 7, duration: "18s", delay: "1.5s", drift: "-15px" },
  { left: "91%", top: "76%", size: 4, duration: "16s", delay: "4.5s", drift: "12px" },
  { left: "54%", top: "24%", size: 5, duration: "22s", delay: "2.5s", drift: "15px" },
  { left: "12%", top: "22%", size: 4, duration: "18s", delay: "7s", drift: "10px" },
  { left: "88%", top: "26%", size: 5, duration: "19s", delay: "5.5s", drift: "-12px" },
];

export function FloatingParticles() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`particle-float absolute rounded-full bg-primary/35 ${
            idx >= 6 ? "hidden sm:block" : ""
          }`}
          style={
            {
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              "--duration": p.duration,
              "--delay": p.delay,
              "--drift-x": p.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
