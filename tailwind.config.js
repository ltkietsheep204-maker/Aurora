/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        dark: { 900: "#0a0a0f", 800: "#12121a", 700: "#1a1a25", 600: "#222230", 500: "#2a2a38" },
        neon: { green: "#00ff88", red: "#ff3366", blue: "#3b82f6", yellow: "#fbbf24", purple: "#a855f7" },
      },
    },
  },
  plugins: [],
};
