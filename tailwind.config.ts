import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f2f9eb",
          100: "#e2f2d2",
          200: "#c6e6aa",
          500: "#689f38",
          600: "#558b2f",
          700: "#33691e",
        },
      },
    },
  },
  plugins: [],
};

export default config;
