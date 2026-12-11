/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', "system-ui", "sans-serif"],
        display: ['"Barlow Condensed"', '"Inter Variable"', "sans-serif"],
      },
      colors: {
        navy: { 50: "#f2f5fa", 100: "#e1e7f1", 200: "#c3cfe3", 300: "#97abcb", 400: "#6784ae", 500: "#486491", 600: "#394f77", 700: "#2f4062", 800: "#1c2a44", 900: "#111b2f", 950: "#0a1220" },
        concrete: { 50: "#f7f7f6", 100: "#eeeeec", 200: "#dcdcd9", 300: "#c3c3bf", 400: "#a2a29d", 500: "#82827d", 600: "#686863", 700: "#53534f", 800: "#3a3a37", 900: "#262624" },
        accent: { 300: "#fcd38a", 400: "#f6b958", 500: "#ee9d2b", 600: "#d4801a", 700: "#ae6416" },
      },
      boxShadow: {
        soft: "0 1px 2px rgba(10,18,32,.04), 0 8px 24px -8px rgba(10,18,32,.10)",
        lift: "0 2px 4px rgba(10,18,32,.06), 0 24px 48px -16px rgba(10,18,32,.28)",
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: { shimmer: "shimmer 1.4s infinite" },
    },
  },
  plugins: [],
};
