import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        lacquer: "#0e0c0a",
        ink: "#16130f",
        gold: "#c9a24f",
        parchment: "#ece5d6",
      },
      fontFamily: {
        serif: ["var(--font-display)", "Iowan Old Style", "Baskerville", "serif"],
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        gold: "0 0 26px rgba(201, 162, 79, 0.2)",
      },
    },
  },
  plugins: [],
} satisfies Config;
