import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Everything2U — Online Grocery & Essentials",
    short_name: "Everything2U",
    description:
      "Order fresh groceries, staples, and daily essentials from Everything2U.",
    start_url: "/",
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
