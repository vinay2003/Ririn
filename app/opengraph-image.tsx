import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(145deg, #2b221d 0%, #3b2d25 52%, #241b16 100%)",
          padding: 48,
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 42,
            border: "3px solid rgba(234, 184, 72, 0.55)",
            background: "rgba(252, 249, 244, 0.04)",
            padding: 48,
            textAlign: "center",
          }}
        >
          <svg
            width="92"
            height="92"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ marginBottom: 24 }}
          >
            <path
              d="M16 27.2C15.5 27.2 4.5 20.4 4.5 12.1C4.5 8.1 7.6 5.2 11.1 5.2C13.4 5.2 15 6.4 16 8C17 6.4 18.6 5.2 20.9 5.2C24.4 5.2 27.5 8.1 27.5 12.1C27.5 20.4 16.5 27.2 16 27.2Z"
              fill="#EAB848"
              stroke="#FFF2CF"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>

          <div
            style={{
              fontSize: 19,
              letterSpacing: 6,
              textTransform: "uppercase",
              color: "#EAB848",
              marginBottom: 18,
              fontFamily: "sans-serif",
              fontWeight: 600,
            }}
          >
            Private Edition · Vinay & Ririn
          </div>

          <div
            style={{
              fontSize: 64,
              color: "#FCF9F4",
              fontWeight: 600,
              lineHeight: 1.15,
              marginBottom: 20,
            }}
          >
            Untuk Ririn, Istriku Tersayang
          </div>

          <div
            style={{
              fontSize: 26,
              color: "#E5D5C0",
              maxWidth: 760,
              lineHeight: 1.45,
              fontStyle: "italic",
            }}
          >
            A quiet, safe little keepsake crafted with patience and love.
          </div>

          <div
            style={{
              marginTop: 34,
              fontSize: 18,
              color: "rgba(234, 184, 72, 0.9)",
              letterSpacing: 3,
              fontFamily: "sans-serif",
            }}
          >
            16 NOV 2026 · INDIA ↔ INDONESIA
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
