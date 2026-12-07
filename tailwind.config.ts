import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: {
    colors: { ink: "#090a12", panel: "#111321", violet: "#8b5cf6", electric: "#4f7cff" },
    boxShadow: { glow: "0 0 35px rgba(139,92,246,.18)" }
  }},
  plugins: []
};
export default config;
