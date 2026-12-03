import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: "#F6F1E6", subtle: "#EDE6D6", raised: "#FFFCF4" },
        paper: { DEFAULT: "#F6F1E6", raised: "#FFFCF4", deep: "#EDE6D6", edge: "#E3DACA" },
        line: { DEFAULT: "#D8CFBE", strong: "#C2B7A2" },
        text: { DEFAULT: "#23211D", 2: "#5E594F", 3: "#6A6458" },
        ink: { DEFAULT: "#23211D", 2: "#5E594F", 3: "#6A6458" },
        accent: { DEFAULT: "#10695C", weak: "#E2EEE9", ink: "#0C5449" },
        risk: {
          attention: "#7E570F",
          revisit: "#8F3D14",
          doctor: "#8A2119",
          "attention-bg": "#FBF6EA",
          "revisit-bg": "#FBF0EA",
          "doctor-bg": "#FAEEED",
        },
      },
      fontFamily: {
        sans: [
          "Ma Shan Zheng",
          "Inter",
          "-apple-system",
          "Segoe UI",
          "PingFang SC",
          "Hiragino Sans GB",
          "Microsoft YaHei",
          "Noto Sans SC",
          "sans-serif",
        ],
        hand: ["Segoe Print", "Bradley Hand", "Kaiti SC", "KaiTi", "STKaiti", "serif"],
        cream: ["Gaegu", "Segoe Print", "Bradley Hand", "cursive"],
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
        card: "14px",
        tight: "8px",
        ctl: "6px",
        tag: "4px",
      },
      boxShadow: {
        float: "0 1px 2px rgba(0,0,0,.04), 0 8px 24px -8px rgba(0,0,0,.10)",
        paper: "0 1px 0 rgba(35,33,29,.06), 0 10px 20px -14px rgba(35,33,29,.35)",
        lift: "0 14px 28px -20px rgba(35,33,29,.45)",
        sticker: "0 1px 0 rgba(35,33,29,.12)",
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
