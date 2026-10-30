import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: "#FFFFFF", subtle: "#F7F7F8" },
        line: { DEFAULT: "#E9E9EC", strong: "#DCDCE0" },
        text: { DEFAULT: "#17171A", 2: "#6A6A73", 3: "#9B9BA4" },
        accent: { DEFAULT: "#10695C", weak: "#EDF4F2" },
        risk: {
          attention: "#A9761A",
          revisit: "#B0501E",
          doctor: "#A32B22",
          "attention-bg": "#FBF6EA",
          "revisit-bg": "#FBF0EA",
          "doctor-bg": "#FAEEED",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "Segoe UI",
          "PingFang SC",
          "Hiragino Sans GB",
          "Microsoft YaHei",
          "Noto Sans SC",
          "sans-serif",
        ],
      },
      fontSize: {
        "2xs": ["11px", "1.5"],
        xs: ["12px", "1.5"],
        sm: ["13px", "1.5"],
        base: ["14px", "1.6"],
        lg: ["15px", "1.75"],
        xl: ["20px", "1.4"],
        "3xl": ["28px", "1.3"],
      },
      borderRadius: {
        DEFAULT: "8px",
        card: "10px",
        tag: "4px",
      },
      boxShadow: {
        float: "0 1px 2px rgba(0,0,0,.04), 0 8px 24px -8px rgba(0,0,0,.10)",
      },
      spacing: {
        18: "72px",
      },
      keyframes: {},
      animation: {},
    },
  },
  plugins: [],
} satisfies Config;
