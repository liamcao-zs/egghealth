import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "../components/ui";
import { useMember } from "../app/member-context";
import { ApiError, indicatorApi, reportApi } from "../lib/api";
import { flagFor, flagText, refText as formatRef } from "../lib/metrics";
import type { Indicator, MetricInput, ReportDetail } from "../lib/types";
import { categoryLabels, reportTypeLabels } from "../lib/utils";

interface EditRow {
  key: string;
  indicatorCode: string;
  name: string;
  category: string;
  valueType: "NUMERIC" | "TEXT";
  defaultUnit: string;
  unit: string;
  value: string;
  valueText: string;
  refLower: string;
  refUpper: string;
  flagOverride: "" | "H" | "L" | "N";
}

const GROUP_ORDER = [
  ["BLOOD", ["BLOOD"]],
  ["LIVER", ["LIVER"]],
  ["RENAL", ["RENAL"]],
  ["GLUCOSE", ["GLUCOSE", "LIPID"]],
  ["URINE", ["URINE"]],
  ["VITAL", ["VITAL"]],
  ["OTHER", ["OTHER"]],
] as const;

const groupTitle: Record<string, string> = {
  BLOOD: "血常规",
  LIVER: "肝功能",
  RENAL: "肾功能",
  GLUCOSE: "血糖血脂",
  URINE: "尿常规",
  VITAL: "体征",
  OTHER: "其他",
};

function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function rowFromMetric(metric: ReportDetail["metrics"][number], indicator?: Indicator): EditRow {
  return {
    key: metric.id,
    indicatorCode: metric.indicatorCode,
    name: metric.indicatorName,
    category: metric.category,
    valueType: metric.valueText ? "TEXT" : "NUMERIC",
    defaultUnit: indicator?.defaultUnit ?? metric.unit,
    unit: metric.unit,
    value: metric.value === null ? "" : String(metric.value),
    valueText: metric.valueText ?? "",
    refLower: metric.refLower === null ? "" : String(metric.refLower),
    refUpper: metric.refUpper === null ? "" : String(metric.refUpper),
    flagOverride: metric.flagOverridden ? (metric.flag as "H" | "L" | "N") : "",
  };
}

export function ReportNewPage() {
  const { memberId: routeMemberId, reportId } = useParams();
  const { members, loading: membersLoading } = useMember();
  const [search] = useSearchParams();
  const draftId = search.get("draft") ?? reportId;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const indicators = useQuery({
    queryKey: ["indicators"],
    queryFn: () => indicatorApi.list({ enabled: true }),
    staleTime: 5 * 60 * 1000,
  });
  const draft = useQuery({
    queryKey: ["report", draftId],
    queryFn: () => reportApi.get(draftId!),
    enabled: Boolean(draftId),
  });
  const memberId = routeMemberId ?? draft.data?.memberId;
  const member = members.find((item) => item.id === memberId) ?? null;

  const [examDate, setExamDate] = useState(localToday());
  const [institution, setInstitution] = useState("");
  const [reportType, setReportType] = useState("GENERAL");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<EditRow[]>([]);
  const [addCode, setAddCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const initialized = useRef(false);
  const keyCounter = useRef(0);

  const indicatorMap = useMemo(
    () => new Map((indicators.data?.items ?? []).map((item) => [item.code, item])),
    [indicators.data],
  );

  useEffect(() => {
    if (!draftId || !draft.data || initialized.current) return;
    initialized.current = true;
    setExamDate(draft.data.examDate);
    setInstitution(draft.data.institution ?? "");
    setReportType(draft.data.reportType ?? "GENERAL");
    setNote(draft.data.note ?? "");
    setRows(
      draft.data.metrics.map((metric) =>
        rowFromMetric(metric, indicatorMap.get(metric.indicatorCode)),
      ),
    );
  }, [draftId, draft.data, indicatorMap]);

  if (draftId && draft.isLoading) {
    return (
      <>
        <PageHeader title="编辑草稿" />
        <Skeleton className="h-64 rounded-card" />
      </>
    );
  }

  if (!membersLoading && !member) {
    return (
      <>
        <PageHeader title="报告录入" />
        <EmptyState
          title="找不到这个成员"
          description="请从家庭档案重新选择成员。"
          action={<Button onClick={() => navigate("/members")}>返回家庭档案</Button>}
        />
      </>
    );
  }
  if (draftId && draft.data && draft.data.status !== "DRAFT") {
    return (
      <>
        <PageHeader title="报告录入" />
        <EmptyState
          title="这份报告已经确认"
          description="已确认报告只读，不能继续编辑。"
          action={<Button onClick={() => navigate(`/reports/${draftId}`)}>查看报告</Button>}
        />
      </>
    );
  }

  const addRow = async (code: string) => {
    if (!code || !member) return;
    const indicator = indicatorMap.get(code);
    if (!indicator) return;
    const key = `new-${keyCounter.current++}`;
    const row: EditRow = {
      key,
      indicatorCode: indicator.code,
      name: indicator.name,
      category: indicator.category,
      valueType: indicator.valueType,
      defaultUnit: indicator.defaultUnit ?? "",
      unit: indicator.defaultUnit ?? "",
      value: "",
      valueText: "",
      refLower: "",
      refUpper: "",
      flagOverride: "",
    };
    setRows((current) => [...current, row]);
    setAddCode("");
    if (indicator.valueType === "NUMERIC") {
      try {
        const range = await indicatorApi.range(indicator.id, member.id, examDate);
        if (range.present) {
          setRows((current) =>
            current.map((item) =>
              item.key === key
                ? {
                    ...item,
                    refLower: range.lower === null ? "" : String(range.lower),
                    refUpper: range.upper === null ? "" : String(range.upper),
                    unit: range.unit || item.unit,
                  }
                : item,
            ),
          );
        }
      } catch {
        // A missing range is displayed as "待维护"; it must not block saving.
      }
    }
  };

  const updateRow = (key: string, patch: Partial<EditRow>) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  };

  const removeRow = (key: string) => {
    setRows((current) => current.filter((row) => row.key !== key));
  };

  const buildPayload = () => {
    if (!examDate) throw new Error("请选择体检日期。");
    if (rows.length === 0) throw new Error("至少录入 1 项指标。");
    const metrics: MetricInput[] = rows.map((row) => {
      if (row.valueType === "TEXT") {
        if (!row.valueText.trim()) throw new Error(`请填写「${row.name}」的结果。`);
        return {
          indicatorCode: row.indicatorCode,
          valueText: row.valueText.trim(),
          unit: row.unit || undefined,
        };
      }
      if (!row.value.trim() || !Number.isFinite(Number(row.value))) {
        throw new Error(`请填写「${row.name}」的有效数值。`);
      }
      return {
        indicatorCode: row.indicatorCode,
        value: Number(row.value),
        unit: row.unit || undefined,
        refLower: row.refLower.trim() === "" ? null : Number(row.refLower),
        refUpper: row.refUpper.trim() === "" ? null : Number(row.refUpper),
        refText: formatRef(row.refLower, row.refUpper),
        flag: row.flagOverride || undefined,
      };
    });
    return {
      examDate,
      institution: institution.trim() || undefined,
      reportType,
      note: note.trim() || undefined,
      metrics,
    };
  };

  const save = async (confirmAfter: boolean) => {
    if (!member) return;
    setError(null);
    let payload: ReturnType<typeof buildPayload>;
    try {
      payload = buildPayload();
    } catch (validationError) {
      setError(validationError instanceof Error ? validationError.message : "请检查录入内容。");
      return;
    }
    setSaving(true);
    try {
      let report: ReportDetail;
      if (draftId) {
        await reportApi.update(draftId, {
          examDate: payload.examDate,
          institution: payload.institution ?? null,
          reportType: payload.reportType,
          note: payload.note ?? null,
        });
        report = await reportApi.replaceMetrics(draftId, payload.metrics);
      } else {
        report = await reportApi.create(member.id, payload);
      }
      await queryClient.invalidateQueries({ queryKey: ["reports", member.id] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      await queryClient.invalidateQueries({ queryKey: ["memberSummary", member.id] });
      await queryClient.invalidateQueries({ queryKey: ["latestAssessment", member.id] });
      if (confirmAfter) {
        const result = await reportApi.confirm(report.id);
        await queryClient.invalidateQueries({ queryKey: ["report", report.id] });
        navigate(
          result.assessmentId
            ? `/members/${member.id}/risk`
            : `/reports/${report.id}`,
          { replace: true },
        );
      } else {
        navigate(`/reports/${report.id}`, { replace: true });
      }
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "保存失败，请稍后重试。",
      );
    } finally {
      setSaving(false);
    }
  };

  const rowsForGroup = (categories: readonly string[]) =>
    rows.filter((row) => categories.includes(row.category));
  const abnormalCount = rows.filter((row) => {
    const flag = flagFor(row.value, row.refLower, row.refUpper);
    return flag === "H" || flag === "L";
  }).length;
  const selectedCodes = new Set(rows.map((row) => row.indicatorCode));
  const available = (indicators.data?.items ?? []).filter(
    (item) => item.enabled && !selectedCodes.has(item.code),
  );

  return (
    <>
      <PageHeader
        title={draftId ? "编辑草稿" : "报告录入"}
        description={
          member
            ? `${member.name} · 逐项录入，确认归档后自动评估`
            : "录入体检指标"
        }
        actions={
          member ? (
            <Button onClick={() => navigate(`/members/${member.id}/reports/ocr`)}>
              切换到拍照识别
            </Button>
          ) : null
        }
      />

      {indicators.isError ? (
        <ErrorState
          message="指标库加载失败，无法录入。"
          action={<Button onClick={() => void indicators.refetch()}>重试</Button>}
        />
      ) : null}

      <div className="eh-card">
      <div className="eh-form-grid">
        <Field label="体检日期" htmlFor="exam-date" className="required">
          <Input
            id="exam-date"
            type="date"
            value={examDate}
            max={localToday()}
            onChange={(event) => setExamDate(event.target.value)}
          />
        </Field>
        <Field label="机构（可选）" htmlFor="institution">
          <Input
            id="institution"
            value={institution}
            onChange={(event) => setInstitution(event.target.value)}
            placeholder="市第一医院体检中心"
          />
        </Field>
        <Field label="报告类型" htmlFor="report-type">
          <Select
            id="report-type"
            value={reportType}
            onChange={(event) => setReportType(event.target.value)}
          >
            {Object.entries(reportTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="备注（可选）" htmlFor="report-note">
          <Input
            id="report-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="年度体检"
          />
        </Field>
      </div>
      </div>

      <div className="eh-toolbar">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-text-2" htmlFor="add-indicator">
            添加指标
          </label>
          <Select
            id="add-indicator"
            className="w-[260px]"
            value={addCode}
            onChange={(event) => {
              const code = event.target.value;
              setAddCode(code);
              void addRow(code);
            }}
            disabled={indicators.isLoading}
          >
            <option value="">选择指标（中文名/编码）</option>
            {available.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}（{item.code}）
              </option>
            ))}
          </Select>
        </div>
        <p className="eh-toolbar-end text-sm text-text-2">
          已录入 <span className="data-font text-text">{rows.length}</span> 项 ·{" "}
          <span className={abnormalCount > 0 ? "text-risk-revisit" : ""}>
            {abnormalCount} 项异常
          </span>
        </p>
      </div>

      {error ? (
        <div className="mt-3">
          <InlineError message={error} />
        </div>
      ) : null}

      {indicators.isLoading ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-32 rounded-card" />
          <Skeleton className="h-32 rounded-card" />
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-4 rounded-card border border-line px-5 py-10 text-center">
          <p className="text-base font-medium text-text">还没有指标</p>
          <p className="mt-1 text-sm text-text-2">
            从上方选择指标，系统会带出单位与参考区间；没有区间也可先保存。
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {GROUP_ORDER.map(([groupKey, categories]) => {
            const groupRows = rowsForGroup(categories);
            if (groupRows.length === 0) return null;
            return (
              <section key={groupKey} aria-labelledby={`group-${groupKey}`}>
                <h2
                  id={`group-${groupKey}`}
                  className="mb-2 text-sm font-medium text-text-2"
                >
                  {groupTitle[groupKey] ?? categoryLabels[groupKey] ?? groupKey}
                </h2>
                <div className="overflow-x-auto rounded-card border border-line">
                  <table className="table-base min-w-[760px]">
                    <thead>
                      <tr>
                        <th scope="col">项目</th>
                        <th scope="col" className="w-28">
                          结果
                        </th>
                        <th scope="col" className="w-32">
                          单位
                        </th>
                        <th scope="col" className="w-52">
                          参考范围
                        </th>
                        <th scope="col" className="w-20">
                          状态
                        </th>
                        <th scope="col" className="w-16 text-right">
                          操作
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupRows.map((row) => {
                        const flag = flagFor(row.value, row.refLower, row.refUpper);
                        const flagClass =
                          flag === "H"
                            ? "text-risk-revisit"
                            : flag === "L"
                              ? "text-risk-attention"
                              : flag === "N"
                                ? "text-text-2"
                                : "text-text-3";
                        return (
                          <tr key={row.key}>
                            <td>
                              <p className="text-sm text-text">{row.name}</p>
                              <p className="text-2xs text-text-3">{row.indicatorCode}</p>
                            </td>
                            <td>
                              {row.valueType === "TEXT" ? (
                                <Input
                                  value={row.valueText}
                                  onChange={(event) =>
                                    updateRow(row.key, { valueText: event.target.value })
                                  }
                                  placeholder="阴性/阳性"
                                  aria-label={`${row.name}结果`}
                                />
                              ) : (
                                <Input
                                  inputMode="decimal"
                                  value={row.value}
                                  onChange={(event) =>
                                    updateRow(row.key, { value: event.target.value })
                                  }
                                  className="text-right"
                                  placeholder="数值"
                                  aria-label={`${row.name}结果`}
                                />
                              )}
                            </td>
                            <td>
                              <Input
                                value={row.unit}
                                onChange={(event) =>
                                  updateRow(row.key, { unit: event.target.value })
                                }
                                aria-label={`${row.name}单位`}
                              />
                            </td>
                            <td>
                              {row.valueType === "TEXT" ? (
                                <span className="text-sm text-text-3">文本项</span>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <Input
                                    inputMode="decimal"
                                    value={row.refLower}
                                    onChange={(event) =>
                                      updateRow(row.key, { refLower: event.target.value })
                                    }
                                    aria-label={`${row.name}参考下限`}
                                    className="w-20"
                                  />
                                  <span className="text-text-3">–</span>
                                  <Input
                                    inputMode="decimal"
                                    value={row.refUpper}
                                    onChange={(event) =>
                                      updateRow(row.key, { refUpper: event.target.value })
                                    }
                                    aria-label={`${row.name}参考上限`}
                                    className="w-20"
                                  />
                                </div>
                              )}
                            </td>
                            <td>
                              <Select
                                className={`h-8 text-sm ${flagClass}`}
                                value={row.flagOverride}
                                aria-label={`${row.name}状态`}
                                onChange={(event) =>
                                  updateRow(row.key, {
                                    flagOverride: event.target.value as EditRow["flagOverride"],
                                  })
                                }
                              >
                                <option value="">
                                  自动（
                                  {row.valueType === "TEXT"
                                    ? row.valueText || "待确认"
                                    : flagText(flag)}
                                  ）
                                </option>
                                <option value="H">偏高</option>
                                <option value="L">偏低</option>
                                <option value="N">正常</option>
                              </Select>
                            </td>
                            <td>
                              <Button
                                variant="text"
                                className="w-full justify-end px-0"
                                onClick={() => removeRow(row.key)}
                                aria-label={`删除 ${row.name}`}
                              >
                                删除
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-10 mt-6 border-t border-line bg-bg/95 py-3 backdrop-blur-[2px] md:bottom-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-text-3">确认归档后将触发风险评估；草稿可继续修改。</p>
          <div className="flex gap-2">
            <Button
              onClick={() => void save(false)}
              loading={saving}
              disabled={rows.length === 0}
            >
              保存草稿
            </Button>
            <Button
              variant="primary"
              onClick={() => setConfirmOpen(true)}
              disabled={rows.length === 0 || saving}
            >
              确认归档
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          void save(true);
        }}
        title="确认归档这份报告？"
        description={`本次 ${rows.length} 项指标，${abnormalCount} 项超出参考区间。确认后报告只读，并触发风险评估。`}
        confirmText="确认归档"
        loading={saving}
      />
    </>
  );
}
