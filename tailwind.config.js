/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#FFF4EA",
          100: "#FFE2CC",
          500: "#FC8019",
          600: "#F97316",
          700: "#E46F12"
        },
        secondary: {
          100: "#FEE8D7",
          500: "#FBA65B"
        },
        success: {
          100: "#DCFCE7",
          500: "#22C55E",
          600: "#16A34A"
        },
        canvas: "#F4F5F7",
        ink: "#1D1D1F"
      },
      boxShadow: {
        panel: "0 14px 32px rgba(2, 6, 23, 0.12)"
      }
    }
  },
  plugins: []
};
