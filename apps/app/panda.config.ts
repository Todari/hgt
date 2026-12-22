import { defineConfig } from "@pandacss/dev";

export default defineConfig({
  preflight: true,

  include: ["./src/**/*.{js,jsx,ts,tsx}", "../../packages/ui/src/**/*.{js,jsx,ts,tsx}"],

  exclude: [],

  theme: {
    extend: {
      tokens: {
        colors: {
          ink: {
            50: { value: "#f6f7f9" },
            100: { value: "#e2e8f0" },
            300: { value: "#8692a5" },
            400: { value: "#607086" },
            500: { value: "#56657a" },
            600: { value: "#475569" },
            700: { value: "#334155" },
            900: { value: "#1e293b" },
            950: { value: "#0f172a" },
          },
          primary: {
            50: { value: "#fff0ec" },
            100: { value: "#ffd3ca" },
            200: { value: "#ffad9f" },
            300: { value: "#ff7d6c" },
            400: { value: "#f0655a" },
            500: { value: "#ff4f3f" },
            600: { value: "#d93629" },
            700: { value: "#b9261c" },
            900: { value: "#681811" },
          },
          surface: {
            card: { value: "#ffffff" },
            paper: { value: "#fff8f5" },
            hairline: { value: "rgba(15, 23, 42, 0.10)" },
          },
          glass: {
            clear: { value: "rgba(255, 255, 255, 0.66)" },
            milk: { value: "rgba(255, 255, 255, 0.92)" },
            frost: { value: "rgba(248, 250, 252, 0.92)" },
            stroke: { value: "rgba(15, 23, 42, 0.12)" },
            hairline: { value: "rgba(15, 23, 42, 0.10)" },
          },
        },
        fontWeights: {
          black: { value: "700" },
          extrabold: { value: "700" },
        },
        radii: {
          control: { value: "12px" },
          liquid: { value: "20px" },
          vessel: { value: "20px" },
          capsule: { value: "999px" },
        },
        shadows: {
          cardSoft: { value: "0 4px 16px rgba(15, 23, 42, 0.045)" },
          glassFloat: { value: "0 8px 20px rgba(15, 23, 42, 0.10)" },
          glassLift: { value: "0 4px 12px rgba(15, 23, 42, 0.08)" },
        },
      },
    },
  },

  syntax: "object-literal",
  jsxFramework: "react",

  outdir: "styled-system",
});
