import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ZionaMart — Local Provisional Stores Online",
    short_name: "ZionaMart",
    description:
      "Order fresh groceries, staples, and daily essentials from your trusted neighborhood provisional store.",
    start_url: "/sri-lakshmi",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#4d7c0f",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
