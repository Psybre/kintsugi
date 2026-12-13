import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        lacquer: "#090707",
        ink: "#120d0d",
        gold: "#D4AF37",
        parchment: "#eadfc8",
      },
      fontFamily: {
        serif: ["var(--font-display)", "Iowan Old Style", "Baskerville", "serif"],
        sans: ["var(--font-sans)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        gold: "0 0 26px rgba(212, 175, 55, 0.2)",
      },
    },
  },
  plugins: [],
} satisfies Config;
