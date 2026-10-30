export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  role: "USER" | "ADMIN";
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export interface MemberSummary {
  member: { id: string; name: string };
  latestReport: {
    id: string;
    examDate: string;
    metricCount: number;
    abnormalCount: number;
  } | null;
  latestAssessment: {
    id: string;
    overallLevel: string;
    critical: boolean;
    needsReview: boolean;
    confidence: number;
    createdAt: string;
  } | null;
  counts: { reports: number; assessments: number; plans: number };
  planToday: { planId: string; done: number; total: number } | null;
}

export interface CompareValue {
  memberId: string;
  value: number | null;
  date: string | null;
  flag: string;
  refLower: number | null;
  refUpper: number | null;
  applicable: boolean;
}

export interface CompareRow {
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  values: CompareValue[];
}

export interface CompareResponse {
  codes: string[];
  members: Array<{ id: string; name: string }>;
  rows: CompareRow[];
}

export interface AdminRange {
  id: string;
  indicatorId: string;
  sex: string;
  ageMin: number;
  ageMax: number;
  pregnancy: string;
  lower: number | null;
  upper: number | null;
  lowerInclusive: boolean;
  upperInclusive: boolean;
  unit: string;
  source: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface Member {
  id: string;
  name: string;
  relation: string;
  sex: "MALE" | "FEMALE" | "OTHER";
  age: number;
  birthYear: number;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  pregnancyStatus: string | null;
  phone: string | null;
  notes: string | null;
  reportCount: number;
  lastExamDate: string | null;
  latestLevel: string | null;
}

export interface Indicator {
  id: string;
  code: string;
  name: string;
  aliases: string[];
  category: string;
  defaultUnit: string | null;
  valueType: "NUMERIC" | "TEXT";
  precision: number;
  enabled: boolean;
  sortOrder?: number;
  description?: string | null;
}

export interface ReferenceRange {
  indicatorId: string;
  lower: number | null;
  upper: number | null;
  lowerInclusive: boolean;
  upperInclusive: boolean;
  unit: string;
  source?: string | null;
  specificity?: string;
  present: boolean;
  message?: string;
}

export interface ReportMetric {
  id: string;
  indicatorId: string;
  indicatorCode: string;
  indicatorName: string;
  category: string;
  value: number | null;
  valueText: string | null;
  displayValue: string;
  unit: string;
  refLower: number | null;
  refUpper: number | null;
  refText: string | null;
  flag: "H" | "L" | "N" | "UNKNOWN";
  flagOverridden: boolean;
  sourcePage: number | null;
  bbox: number[] | null;
  evidence: string | null;
  ocrConfidence: number | null;
  corrected: boolean;
}

export interface ReportSummary {
  id: string;
  memberId: string;
  examDate: string;
  institution: string | null;
  source: "MANUAL" | "OCR";
  status: "DRAFT" | "CONFIRMED" | "VOID";
  metricCount: number;
  abnormalCount: number;
  overallLevel: string | null;
  createdAt: string;
}

export interface ReportDetail extends ReportSummary {
  reportType: string | null;
  note: string | null;
  fileMime: string | null;
  confirmedAt: string | null;
  metrics: ReportMetric[];
  assessmentId: string | null;
  needsReview?: boolean;
}

export interface MetricInput {
  indicatorCode: string;
  value?: number | null;
  valueText?: string | null;
  unit?: string;
  refLower?: number | null;
  refUpper?: number | null;
  refText?: string | null;
  flag?: "H" | "L" | "N" | null;
  rawName?: string | null;
  sourcePage?: number | null;
  bbox?: number[] | null;
  evidence?: string | null;
  ocrConfidence?: number | null;
  corrected?: boolean;
}

export interface ReportCreate {
  examDate: string;
  institution?: string;
  reportType?: string;
  note?: string;
  metrics: MetricInput[];
}

export interface TrendPoint {
  date: string;
  value: number;
  flag: string;
  refLower: number | null;
  refUpper: number | null;
}

export interface TrendSeries {
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  points: TrendPoint[];
  summary: {
    latest: number | null;
    latestDate: string | null;
    delta: number | null;
    deltaFrom: string | null;
    consecutiveAbnormal: number;
    text: string;
  };
}

export interface TrendResponse {
  memberId: string;
  series: TrendSeries[];
  rangeSegments: Array<{
    indicatorCode: string;
    from: string;
    to: string | null;
    lower: number | null;
    upper: number | null;
  }>;
}

export interface Finding {
  id: string;
  indicatorCode: string | null;
  indicatorName: string | null;
  value: number | null;
  unit: string | null;
  level: string;
  critical: boolean;
  ruleCode: string;
  explanation: string;
  action: string;
  source: string | null;
  reportedAt: string;
}

export interface Assessment {
  id: string;
  memberId: string;
  reportId: string;
  ruleSetVersion: string;
  overallLevel: string;
  critical: boolean;
  needsReview: boolean;
  confidence: number;
  dataCompleteness: number;
  summary: {
    totalFindings: number;
    seeDoctor: number;
    revisit: number;
    attention: number;
    unknown: number;
  };
  findings: Finding[];
  disclaimer: string;
  createdAt: string;
}

export interface AssessmentTrace {
  assessmentId: string;
  ruleSetVersion: string;
  engineVersion: string;
  inputHash: string;
  latencyMs: number;
  confidenceComponents: Record<string, number>;
  matched: Array<Record<string, unknown>>;
  notMatchedTop: Array<Record<string, unknown>>;
  conflictResolution: string;
  dataQuality: Record<string, number>;
  dataQualityFindings: Array<{
    indicatorCode?: string | null;
    indicatorName?: string | null;
    reasons?: string[];
  }>;
  evaluatedRules: number;
}

export interface PlanItem {
  id: string;
  dayOfWeek: number;
  category: "DIET" | "EXERCISE";
  content: string;
  done: boolean;
  doneAt: string | null;
}

export interface PlanDay {
  dayOfWeek: number;
  date: string;
  diet: string;
  exercise: string;
  doneDiet: boolean;
  doneExercise: boolean;
  dietItemId: string | null;
  exerciseItemId: string | null;
}

export interface Plan {
  id: string;
  memberId: string;
  assessmentId: string;
  weekStart: string;
  status: string;
  sourceNote: string;
  days: PlanDay[];
  precautions: string;
  disclaimer: string;
  items?: PlanItem[];
}

export interface ArticleSummary {
  slug: string;
  title: string;
  summary: string;
  category: string;
  readMinutes: number;
  publishedAt: string | null;
}

export interface Article extends ArticleSummary {
  contentMd: string;
  tags: string[];
  relatedIndicators: Array<{ code: string; name: string }>;
  disclaimer: string;
}

export interface OcrRow {
  rowId: string;
  lineNo: number;
  rawName: string;
  indicatorCode: string | null;
  indicatorName: string | null;
  value: number | null;
  valueText: string | null;
  unit: string | null;
  refLower: number | null;
  refUpper: number | null;
  refText: string | null;
  flag: string;
  page: number | null;
  bbox: number[] | null;
  evidence: string;
  confidence: number;
  needsReview: boolean;
  corrected?: boolean;
  matchCandidates: Array<{ code: string; name: string; score: number }>;
}

export interface OcrJob {
  id: string;
  status: "PENDING" | "RUNNING" | "PARSED" | "FAILED" | "APPLIED";
  layoutType: string | null;
  progress: number;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface OcrResult {
  jobId: string;
  layoutType: string;
  layoutConfidence: number;
  engineVersion: string;
  rows: OcrRow[];
  summary: { total: number; needsReview: number; unmatched: number };
  warnings: string[];
}

export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code: string;
  traceId: string;
  errors: Array<{ field: string; message: string }>;
}

export interface AdminAdvice {
  id: string;
  indicatorId: string | null;
  level: string | null;
  title: string;
  bodyMd: string;
  sourceRef: string | null;
  enabled: boolean;
}

export interface AdminRule {
  id: string;
  version: string;
  code: string;
  name: string;
  priority: number;
  severity: string;
  critical: boolean;
  scope: string;
  condition: unknown;
  explainTemplate: string;
  actionTemplate: string;
  sourceRef: string | null;
  enabled: boolean;
  hitCount: number;
}

export interface AdminStats {
  members: number;
  reports: number;
  assessments: number;
  ocrSuccessRate: number;
  needsReview: number;
  topRules: Array<{ code: string; count: number }>;
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  memberId: string | null;
  ip: string | null;
  result: string;
  createdAt: string;
}
