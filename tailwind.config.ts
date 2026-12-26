import { type Config } from "tailwindcss"

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx}",
    "./src/components/**/*.{js,ts,jsx,tsx}",
    "./src/app/**/*.{js,ts,jsx,tsx}",
    "./src/app/**/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#F8F7F4",
        foreground: "#1A1A1A",
        accent: "#E85D26",
        sage: "#88B04B",
        red: "#C41E3A",
        amber: "#D97706",
        cream: "#FFF8F0",
        charcoal: "#1F1F1F",
      },
      fontFamily: {
        display: ["Fraunces", "Clash Display", "sans-serif"],
        ui: ["Inter", "Geist", "sans-serif"],
      },
      borderRadius: {
        lg: "20px",
        md: "16px",
        sm: "12px",
        pill: "9999px",
      },
      boxShadow: {
        card: "0 4px 20px rgba(0,0,0,0.08)",
        button: "0 2px 8px rgba(0,0,0,0.1)",
        lift: "0 4px 12px rgba(0,0,0,0.05)",
      },
      transitionProperty: {
        DEFAULT: "color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease",
      },
    },
  },
  plugins: [],
} satisfies Config
