/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        conatacoch: {
          green: "#2EA843",
          dark: "#1C1C1C",
          bg: "#F8FAFC",
        },
      },
    },
  },
  plugins: [],
};