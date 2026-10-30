import { clearToken, getToken, UNAUTHORIZED_EVENT } from "./auth-store";
import type {
  AdminAdvice,
  AdminRange,
  AdminRule,
  AdminStats,
  Article,
  ArticleSummary,
  Assessment,
  AssessmentTrace,
  AuditLogEntry,
  CompareResponse,
  Indicator,
  LoginResponse,
  Member,
  MemberSummary,
  OcrJob,
  OcrResult,
  Page,
  Plan,
  ProblemDetail,
  ReferenceRange,
  ReportCreate,
  ReportDetail,
  ReportSummary,
  TrendResponse,
  User,
} from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "/api/v1";

export class ApiError extends Error {
  readonly problem: ProblemDetail;
  readonly status: number;

  constructor(problem: ProblemDetail, status: number) {
    super(problem.detail || problem.title || "请求失败");
    this.problem = problem;
    this.status = status;
  }
}

async function toProblem(response: Response): Promise<ApiError> {
  let body: Partial<ProblemDetail> = {};
  try {
    body = (await response.json()) as Partial<ProblemDetail>;
  } catch {
    body = {};
  }
  return new ApiError(
    {
      type: body.type ?? "",
      title: body.title ?? "请求失败",
      status: response.status,
      detail: body.detail ?? "请求失败，请稍后重试。",
      instance: body.instance ?? "",
      code: body.code ?? "INTERNAL_ERROR",
      traceId: body.traceId ?? "",
      errors: body.errors ?? [],
    },
    response.status,
  );
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }
  const response = await fetch(`${BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body,
    signal: options.signal,
  });
  if (response.status === 401) {
    clearToken();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  if (!response.ok) throw await toProblem(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const authApi = {
  login: (username: string, password: string) =>
    request<LoginResponse>("/auth/login", {
      method: "POST",
      body: { username, password },
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<User>("/auth/me"),
};

export const memberApi = {
  list: (page = 0, size = 100) =>
    request<Page<Member>>(`/members?page=${page}&size=${size}`),
  get: (id: string) => request<Member>(`/members/${id}`),
  create: (payload: Record<string, unknown>) =>
    request<Member>("/members", { method: "POST", body: payload }),
  update: (id: string, payload: Record<string, unknown>) =>
    request<Member>(`/members/${id}`, { method: "PATCH", body: payload }),
  remove: (id: string) => request<void>(`/members/${id}`, { method: "DELETE" }),
  summary: (id: string) => request<MemberSummary>(`/members/${id}/summary`),
  compare: (memberIds: string[], codes: string[] = []) => {
    const search = new URLSearchParams({ memberIds: memberIds.join(",") });
    if (codes.length) search.set("codes", codes.join(","));
    return request<CompareResponse>(`/members/compare?${search.toString()}`);
  },
};

export const indicatorApi = {
  list: (params: { category?: string; q?: string; enabled?: boolean } = {}) => {
    const search = new URLSearchParams();
    if (params.category) search.set("category", params.category);
    if (params.q) search.set("q", params.q);
    if (params.enabled !== undefined) search.set("enabled", String(params.enabled));
    return request<{ items: Indicator[] }>(`/indicators?${search.toString()}`);
  },
  range: (indicatorId: string, memberId: string, examDate: string) =>
    request<ReferenceRange>(
      `/indicators/${indicatorId}/range?memberId=${memberId}&examDate=${examDate}`,
    ),
};

export const reportApi = {
  list: (memberId: string, params: Record<string, string> = {}) => {
    const search = new URLSearchParams(params);
    return request<Page<ReportSummary>>(`/members/${memberId}/reports?${search.toString()}`);
  },
  get: (reportId: string) => request<ReportDetail>(`/reports/${reportId}`),
  create: (memberId: string, payload: ReportCreate) =>
    request<ReportDetail>(`/members/${memberId}/reports`, {
      method: "POST",
      body: payload,
    }),
  update: (reportId: string, payload: Record<string, unknown>) =>
    request<ReportDetail>(`/reports/${reportId}`, { method: "PATCH", body: payload }),
  replaceMetrics: (reportId: string, metrics: unknown[]) =>
    request<ReportDetail>(`/reports/${reportId}/metrics`, {
      method: "PUT",
      body: { metrics },
    }),
  confirm: (reportId: string) =>
    request<{
      reportId: string;
      status: string;
      assessmentId: string | null;
      overallLevel: string | null;
      critical: boolean;
      needsReview: boolean;
    }>(`/reports/${reportId}/confirm`, { method: "POST" }),
  remove: (reportId: string, confirmed = false) =>
    request<void>(`/reports/${reportId}?confirm=${confirmed}`, { method: "DELETE" }),
  revise: (reportId: string) =>
    request<ReportDetail>(`/reports/${reportId}/revisions`, { method: "POST" }),
  fileUrl: (reportId: string) => `${BASE}/reports/${reportId}/file`,
  file: async (reportId: string): Promise<Blob> => {
    const headers = new Headers();
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${BASE}/reports/${reportId}/file`, { headers });
    if (response.status === 401) {
      clearToken();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    if (!response.ok) throw await toProblem(response);
    return response.blob();
  },
  assess: (reportId: string, force = false) =>
    request<Assessment>(`/reports/${reportId}/assess?force=${force}`, { method: "POST" }),
};

export const trendApi = {
  get: (memberId: string, codes: string[], range: string) =>
    request<TrendResponse>(
      `/members/${memberId}/trends?codes=${encodeURIComponent(codes.join(","))}&range=${range}`,
    ),
};

export const ocrApi = {
  upload: (memberId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ jobId: string; status: string; createdAt: string }>(
      `/members/${memberId}/ocr-jobs`,
      { method: "POST", body: form },
    );
  },
  job: (jobId: string) => request<OcrJob>(`/ocr-jobs/${jobId}`),
  result: (jobId: string) => request<OcrResult>(`/ocr-jobs/${jobId}/result`),
  apply: (jobId: string, payload: Record<string, unknown>) =>
    request<{ reportId: string; status: string }>(`/ocr-jobs/${jobId}/apply`, {
      method: "POST",
      body: payload,
    }),
  retry: (jobId: string, layoutHint = "auto") =>
    request<{ jobId: string; status: string }>(`/ocr-jobs/${jobId}/retry`, {
      method: "POST",
      body: { layoutHint },
    }),
};

export const assessmentApi = {
  latest: (memberId: string) =>
    request<Assessment>(`/members/${memberId}/assessments/latest`),
  get: (assessmentId: string) => request<Assessment>(`/assessments/${assessmentId}`),
  trace: (assessmentId: string) =>
    request<AssessmentTrace>(`/assessments/${assessmentId}/trace`),
};

export const planApi = {
  get: (memberId: string, weekStart?: string) =>
    request<Plan>(
      `/members/${memberId}/plans${weekStart ? `?weekStart=${weekStart}` : ""}`,
    ),
  generate: (memberId: string, assessmentId: string, weekStart: string, force = false) =>
    request<Plan>(`/members/${memberId}/plans`, {
      method: "POST",
      body: { assessmentId, weekStart, force },
    }),
  toggleItem: (itemId: string, done: boolean) =>
    request<unknown>(`/plan-items/${itemId}`, { method: "PATCH", body: { done } }),
};

export const articleApi = {
  list: (params: { category?: string; q?: string; page?: number; size?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.category) search.set("category", params.category);
    if (params.q) search.set("q", params.q);
    search.set("page", String(params.page ?? 0));
    search.set("size", String(params.size ?? 20));
    return request<Page<ArticleSummary>>(`/articles?${search.toString()}`);
  },
  get: (slug: string) => request<Article>(`/articles/${slug}`),
};

export const adminApi = {
  indicators: (params: { q?: string; category?: string; enabled?: boolean } = {}) => {
    const search = new URLSearchParams();
    if (params.q) search.set("q", params.q);
    if (params.category) search.set("category", params.category);
    if (params.enabled !== undefined) search.set("enabled", String(params.enabled));
    return request<{ items: Indicator[] }>(`/admin/indicators?${search.toString()}`);
  },
  createIndicator: (payload: Record<string, unknown>) =>
    request<Indicator>("/admin/indicators", { method: "POST", body: payload }),
  updateIndicator: (id: string, payload: Record<string, unknown>) =>
    request<Indicator>(`/admin/indicators/${id}`, { method: "PATCH", body: payload }),
  disableIndicator: (id: string) =>
    request<Indicator>(`/admin/indicators/${id}`, { method: "DELETE" }),
  ranges: (indicatorId: string) =>
    request<{ items: AdminRange[] }>(`/admin/indicators/${indicatorId}/ranges`),
  createRange: (indicatorId: string, payload: Record<string, unknown>) =>
    request<AdminRange>(`/admin/indicators/${indicatorId}/ranges`, {
      method: "POST",
      body: payload,
    }),
  updateRange: (rangeId: string, payload: Record<string, unknown>) =>
    request<AdminRange>(`/admin/ranges/${rangeId}`, {
      method: "PATCH",
      body: payload,
    }),
  deleteRange: (rangeId: string) =>
    request<void>(`/admin/ranges/${rangeId}`, { method: "DELETE" }),
  advice: (params: Record<string, string> = {}) => {
    const search = new URLSearchParams(params);
    return request<{ items: AdminAdvice[] }>(`/admin/advice?${search.toString()}`);
  },
  createAdvice: (payload: Record<string, unknown>) =>
    request<AdminAdvice>("/admin/advice", { method: "POST", body: payload }),
  updateAdvice: (id: string, payload: Record<string, unknown>) =>
    request<AdminAdvice>(`/admin/advice/${id}`, { method: "PATCH", body: payload }),
  deleteAdvice: (id: string) => request<void>(`/admin/advice/${id}`, { method: "DELETE" }),
  rules: (version?: string) =>
    request<{ items: AdminRule[]; version: string }>(
      `/admin/rules${version ? `?version=${version}` : ""}`,
    ),
  rule: (code: string) => request<AdminRule>(`/admin/rules/${code}`),
  audit: (params: Record<string, string> = {}) => {
    const search = new URLSearchParams(params);
    return request<Page<AuditLogEntry>>(`/admin/audit-logs?${search.toString()}`);
  },
  stats: () => request<AdminStats>("/admin/stats"),
};
