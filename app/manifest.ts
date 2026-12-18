import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Untuk Ririn, Istriku Tersayang 💛",
    short_name: "Untuk Ririn",
    description:
      "A private, safe, pressure-free digital keepsake diary gift created by Vinay for his beloved wife, Ririn.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3ece2",
    theme_color: "#2b221d",
    orientation: "any",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
