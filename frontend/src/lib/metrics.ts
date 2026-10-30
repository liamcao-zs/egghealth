import type { ReportMetric } from "./types";

export function flagFor(
  value: string,
  refLower: string,
  refUpper: string,
): "H" | "L" | "N" | "UNKNOWN" {
  const number = Number(value);
  if (!value.trim() || !Number.isFinite(number)) return "UNKNOWN";
  const lower = refLower.trim() === "" ? null : Number(refLower);
  const upper = refUpper.trim() === "" ? null : Number(refUpper);
  if (lower === null && upper === null) return "UNKNOWN";
  if (upper !== null && Number.isFinite(upper) && number > upper) return "H";
  if (lower !== null && Number.isFinite(lower) && number < lower) return "L";
  return "N";
}

export function flagText(flag: string): string {
  return flag === "H" ? "偏高" : flag === "L" ? "偏低" : flag === "N" ? "正常" : "待确认";
}

export function refText(lower: string, upper: string): string {
  const low = lower.trim();
  const high = upper.trim();
  if (low && high) return `${low}–${high}`;
  if (high) return `≤${high}`;
  if (low) return `≥${low}`;
  return "待维护";
}

export function formatMetricValue(metric: ReportMetric): string {
  return metric.displayValue;
}

export function isAbnormal(metric: { flag: string }): boolean {
  return metric.flag === "H" || metric.flag === "L";
}
