import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(145deg, #3e3028 0%, #2b221d 55%, #1e1713 100%)",
          borderRadius: 112,
          padding: 36,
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
            borderRadius: 84,
            border: "5px solid rgba(223, 170, 78, 0.72)",
            background: "rgba(255, 246, 228, 0.04)",
          }}
        >
          <svg
            width="230"
            height="230"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M16 27.2C15.5 27.2 4.5 20.4 4.5 12.1C4.5 8.1 7.6 5.2 11.1 5.2C13.4 5.2 15 6.4 16 8C17 6.4 18.6 5.2 20.9 5.2C24.4 5.2 27.5 8.1 27.5 12.1C27.5 20.4 16.5 27.2 16 27.2Z"
              fill="#EAB848"
              stroke="#FFF2CF"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M9.8 10.5C10.5 9.1 11.9 8.5 13 8.8"
              stroke="#FFF9E8"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
