/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./public/index.html"],
  theme: {
    extend: {
      colors: {
        zinc: {
          950: "#09090b",
          900: "#18181b",
          850: "#1f1f23",
          800: "#27272a",
        },
      },
    },
  },
  plugins: [],
};
