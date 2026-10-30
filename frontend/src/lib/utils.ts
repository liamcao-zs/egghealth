export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  return value.slice(0, 10);
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(digits).replace(/\.?0+$/, "");
}

export function ageLabel(age: number): string {
  return `${age} 岁`;
}

export const sexLabels: Record<string, string> = {
  MALE: "男",
  FEMALE: "女",
  OTHER: "其他",
};

export const relationLabels: Record<string, string> = {
  SELF: "本人",
  FATHER: "父亲",
  MOTHER: "母亲",
  SPOUSE: "配偶",
  CHILD: "子女",
  OTHER: "其他",
};

export const riskLabels: Record<string, string> = {
  NORMAL: "未见提示",
  ATTENTION: "关注",
  REVISIT: "复查",
  SEE_DOCTOR: "就医",
  UNKNOWN: "待确认",
};

export const reportStatusLabels: Record<string, string> = {
  DRAFT: "草稿",
  CONFIRMED: "已确认",
  VOID: "已作废",
};

export const categoryLabels: Record<string, string> = {
  BLOOD: "血常规",
  LIVER: "肝功能",
  RENAL: "肾功能",
  LIPID: "血糖血脂",
  GLUCOSE: "血糖",
  URINE: "尿常规",
  VITAL: "体征",
  OTHER: "其他",
};

export const sourceLabels: Record<string, string> = {
  MANUAL: "手工",
  OCR: "OCR",
};

export const reportTypeLabels: Record<string, string> = {
  GENERAL: "年度体检",
  BLOOD: "血常规",
  LIVER: "肝功能",
  RENAL: "肾功能",
  LIPID: "血脂",
  URINE: "尿常规",
  OTHER: "其他",
};

export function initials(name: string): string {
  return name.trim().slice(0, 1) || "·";
}
