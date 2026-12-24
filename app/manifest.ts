import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Our Little Space 💛",
    short_name: "Our Space",
    description:
      "A private, safe, pressure-free digital keepsake diary and games space for couples.",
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
