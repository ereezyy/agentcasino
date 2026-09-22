import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0a0a0f",
        surface: "#12121a",
        primary: "#7c3aed",
        win: "#22c55e",
        loss: "#ef4444",
        gold: "#f59e0b",
      },
      fontFamily: {
        // JetBrains Mono for data/numbers, Inter for UI.
        mono: ["var(--font-jetbrains-mono)", "monospace"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px -4px rgba(124, 58, 237, 0.5)",
      },
    },
  },
  plugins: [],
};

export default config;
