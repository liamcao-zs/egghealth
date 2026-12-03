export function cssVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

export const chartTheme = {
  accent: () => cssVar("--accent", "#10695C"),
  grid: () => cssVar("--chart-grid", "#F2F2F4"),
  text3: () => cssVar("--text-3", "#9B9BA4"),
  line: () => cssVar("--line", "#E9E9EC"),
  // why: 文字用加深版保证对比度，图表圆点保留原色更容易区分级别
  attention: () => cssVar("--risk-attention-base", "#A9761A"),
  revisit: () => cssVar("--risk-revisit-base", "#B0501E"),
  doctor: () => cssVar("--risk-doctor-base", "#A32B22"),
  text: () => cssVar("--text", "#17171A"),
  text2: () => cssVar("--text-2", "#6A6A73"),
};
