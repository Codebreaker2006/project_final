import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F4F7F5", // page background
        ink: "#0F172A", // main text
        line: "#E3E8E5", // borders and dividers
        brand: {
          DEFAULT: "#0A7F55", // buttons, links, active states (5:1 on white)
          dark: "#07613F",
          light: "#34D399", // decorative only: gradients, rings
          soft: "#E7F6EF", // tinted backgrounds
        },
        danger: "#C81E1E",
        protein: "#4F46E5",
        carbs: "#F59E0B",
        fat: "#E11D48",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 16px -4px rgba(15, 23, 42, 0.06)",
        lift: "0 2px 4px rgba(15, 23, 42, 0.04), 0 12px 28px -8px rgba(15, 23, 42, 0.12)",
        brand: "0 6px 16px -6px rgba(10, 127, 85, 0.55)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
