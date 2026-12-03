import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Tag,
} from "../components/ui";
import { Icon } from "../components/ui/icon";
import { useMember } from "../app/member-context";
import { ApiError, indicatorApi, ocrApi } from "../lib/api";
import { flagFor, flagText, refText } from "../lib/metrics";
import type { OcrJob, OcrResult, OcrRow } from "../lib/types";
import { reportTypeLabels } from "../lib/utils";

function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

const ALLOWED = ["image/jpeg", "image/png", "application/pdf"];

function fileLabel(file: File): string {
  const size =
    file.size >= 1024 * 1024
      ? `${(file.size / 1024 / 1024).toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;
  return `${file.name} · ${size}`;
}

export function OcrPage() {
  const { memberId } = useParams();
  const { members, loading } = useMember();
  const member = members.find((item) => item.id === memberId) ?? null;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<OcrJob | null>(null);
  const [result, setResult] = useState<OcrResult | null>(null);
  const [rows, setRows] = useState<OcrRow[]>([]);
  const [examDate, setExamDate] = useState(localToday());
  const [institution, setInstitution] = useState("");
  const [reportType, setReportType] = useState("GENERAL");
  const [layoutHint, setLayoutHint] = useState("auto");
  const [uploading, setUploading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const indicators = useQuery({
    queryKey: ["indicators"],
    queryFn: () => indicatorApi.list({ enabled: true }),
    staleTime: 5 * 60 * 1000,
  });
  const indicatorMap = useMemo(
    () => new Map((indicators.data?.items ?? []).map((item) => [item.code, item])),
    [indicators.data],
  );

  useEffect(() => {
    if (!jobId) return;
    let stopped = false;
    let attempts = 0;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const next = await ocrApi.job(jobId);
        if (stopped) return;
        setJob(next);
        if (next.status === "PARSED") {
          const parsed = await ocrApi.result(jobId);
          if (stopped) return;
          setResult(parsed);
          setRows(parsed.rows);
          stopped = true;
          if (timer) window.clearInterval(timer);
        } else if (next.status === "FAILED" || next.status === "APPLIED") {
          stopped = true;
          if (timer) window.clearInterval(timer);
        } else {
          attempts += 1;
          if (attempts > 65) {
            stopped = true;
            if (timer) window.clearInterval(timer);
            setError("识别超时，可重试或手工录入。");
          }
        }
      } catch (pollError) {
        if (stopped) return;
        stopped = true;
        if (timer) window.clearInterval(timer);
        setError(
          pollError instanceof ApiError
            ? pollError.problem.detail
            : "查询识别状态失败，请重试。",
        );
      }
    };
    void tick();
    timer = window.setInterval(tick, 1000);
    return () => {
      stopped = true;
      if (timer) window.clearInterval(timer);
    };
  }, [jobId]);

  if (!loading && !member) {
    return (
      <>
        <PageHeader title="拍照识别" />
        <EmptyState
          title="找不到这个成员"
          description="请从家庭档案重新选择成员。"
          action={<Button onClick={() => navigate("/members")}>返回家庭档案</Button>}
        />
      </>
    );
  }

  const startUpload = async (selected: File) => {
    if (!member) return;
    setError(null);
    if (!ALLOWED.includes(selected.type)) {
      setError("仅支持 JPG、PNG 或 PDF 文件。");
      return;
    }
    if (selected.size > 15 * 1024 * 1024) {
      setError("文件不能超过 15MB。请压缩后重试。");
      return;
    }
    setFile(selected);
    setResult(null);
    setRows([]);
    setJob(null);
    setJobId(null);
    setUploading(true);
    try {
      const created = await ocrApi.upload(member.id, selected);
      setJobId(created.jobId);
    } catch (uploadError) {
      setError(
        uploadError instanceof ApiError
          ? uploadError.problem.detail
          : "上传失败，请检查网络后重试。",
      );
    } finally {
      setUploading(false);
    }
  };

  const retry = async () => {
    if (!jobId) return;
    setError(null);
    setResult(null);
    setRows([]);
    setJob(null);
    try {
      const created = await ocrApi.retry(jobId, layoutHint);
      setJobId(created.jobId);
    } catch (retryError) {
      setError(
        retryError instanceof ApiError
          ? retryError.problem.detail
          : "重新识别失败，请稍后重试。",
      );
    }
  };

  const updateRow = (rowId: string, patch: Partial<OcrRow>) => {
    setRows((current) =>
      current.map((row) =>
        row.rowId === rowId ? { ...row, ...patch, corrected: true } : row,
      ),
    );
  };

  const addRow = () => {
    const first = indicators.data?.items?.[0];
    setRows((current) => [
      ...current,
      {
        rowId: `manual-${Date.now()}`,
        lineNo: current.length + 1,
        rawName: "手工补充",
        indicatorCode: first?.code ?? null,
        indicatorName: first?.name ?? null,
        value: null,
        valueText: null,
        unit: first?.defaultUnit ?? "",
        refLower: null,
        refUpper: null,
        refText: "",
        flag: "UNKNOWN",
        page: null,
        bbox: null,
        evidence: "手工补充行",
        confidence: 1,
        needsReview: true,
        matchCandidates: [],
      },
    ]);
  };

  const removeRow = (rowId: string) => {
    setRows((current) => current.filter((row) => row.rowId !== rowId));
  };

  const lowConfidence = rows.filter(
    (row) => row.indicatorCode && row.confidence < 0.75,
  ).length;
  const unmatched = rows.filter((row) => !row.indicatorCode).length;

  const apply = async () => {
    if (!job || !member) return;
    setError(null);
    if (rows.length === 0) {
      setError("至少保留 1 项指标后再保存。");
      return;
    }
    if (unmatched > 0) {
      setError("还有未匹配的指标，请先选择指标或删除该行。");
      return;
    }
    for (const row of rows) {
      if (row.value === null && !row.valueText) {
        setError(`「${row.rawName}」缺少结果。`);
        return;
      }
    }
    setApplying(true);
    try {
      const applied = await ocrApi.apply(job.id, {
        examDate,
        institution: institution || undefined,
        reportType,
        rows: rows.map((row) => ({
          rowId: row.rowId,
          indicatorCode: row.indicatorCode,
          value: row.value,
          valueText: row.valueText,
          unit: row.unit,
          refLower: row.refLower,
          refUpper: row.refUpper,
          refText: row.refText || refText(String(row.refLower ?? ""), String(row.refUpper ?? "")),
          corrected: row.corrected,
        })),
      });
      await queryClient.invalidateQueries({ queryKey: ["reports", member.id] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      await queryClient.invalidateQueries({ queryKey: ["memberSummary", member.id] });
      await queryClient.invalidateQueries({ queryKey: ["latestAssessment", member.id] });
      navigate(`/reports/${applied.reportId}`, { replace: true });
    } catch (applyError) {
      setError(
        applyError instanceof ApiError
          ? applyError.problem.detail
          : "保存失败，请稍后重试。",
      );
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      <PageHeader
        title="拍照识别"
        description={
          member
            ? `${member.name} · 识别后逐行校对，确认无误再归档`
            : "上传体检报告并校对识别结果"
        }
        actions={
          member ? (
            <Button onClick={() => navigate(`/members/${member.id}/reports/new`)}>
              改用手工录入
            </Button>
          ) : null
        }
      />

      {error ? <InlineError message={error} /> : null}

      <div className="eh-card">
        <div className="eh-form-grid">
          <Field label="体检日期" htmlFor="ocr-exam-date">
            <Input
              id="ocr-exam-date"
              type="date"
              max={localToday()}
              value={examDate}
              onChange={(event) => setExamDate(event.target.value)}
            />
          </Field>
          <Field label="机构（可选）" htmlFor="ocr-institution">
            <Input
              id="ocr-institution"
              value={institution}
              onChange={(event) => setInstitution(event.target.value)}
              placeholder="市第一医院体检中心"
            />
          </Field>
          <Field label="报告类型" htmlFor="ocr-report-type">
            <Select
              id="ocr-report-type"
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
          <Field label="版式" htmlFor="ocr-layout" hint="自动识别失败时可手动指定">
            <Select
              id="ocr-layout"
              value={layoutHint}
              onChange={(event) => setLayoutHint(event.target.value)}
            >
              <option value="auto">自动</option>
              <option value="A">A 标准网格表</option>
              <option value="B">B 分组多栏表</option>
              <option value="C">C 无框线/拍照</option>
            </Select>
          </Field>
        </div>
      </div>

      <div className="eh-ocr-grid">
        <div
          className="eh-dropzone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const dropped = event.dataTransfer.files?.[0];
            if (dropped) void startUpload(dropped);
          }}
        >
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="sr-only"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              if (selected) void startUpload(selected);
              event.target.value = "";
            }}
          />
          <span className="mb-1 text-text-2" aria-hidden="true">
            <Icon name="upload" size={30} />
          </span>
          <h3>把报告放在这里</h3>
          <p className="hint">
            支持 JPG / PNG / PDF，单份不超过 15MB。拍摄时让报告四角都落在画面内。
          </p>
          <div className="actions">
            <Button
              variant="primary"
              onClick={() => fileInput.current?.click()}
              disabled={uploading || applying}
            >
              选择报告照片
            </Button>
            <Button onClick={() => navigate(`/members/${member?.id}/reports/new`)}>
              手工录入
            </Button>
          </div>
          {file ? <p className="mt-2 text-xs text-text-2">{fileLabel(file)}</p> : null}
        </div>

        <div className="eh-stack-md">
          <div className="eh-card">
            <div className="eh-card-head">
              <h2>识别范围</h2>
            </div>
            <div className="eh-info-list">
              <div className="row">
                <span className="k">支持版式</span>
                <span className="v">标准网格表、分组多栏表、无框线拍照三种。</span>
              </div>
              <div className="row">
                <span className="k">自动提取</span>
                <span className="v">指标名、数值、单位与参考区间。</span>
              </div>
              <div className="row">
                <span className="k">低置信度</span>
                <span className="v">低于 80% 的行标为「需确认」，不参与风险判定。</span>
              </div>
              <div className="row">
                <span className="k">隐私</span>
                <span className="v">原图与识别文本加密保存，本机处理。</span>
              </div>
            </div>
          </div>
          <div className="eh-sticky-note is-soft">
            <h2>拍歪了也没关系</h2>
            <p className="mt-1 text-sm leading-6 text-text-2">
              识别失败不会生成半份报告。可以重拍，或直接手工录入；已填内容不会丢。
            </p>
          </div>
        </div>
      </div>

      {job || uploading ? (
        <div className="mt-4 rounded-card border border-line px-4 py-3">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-text-2">
              {uploading
                ? "正在上传…"
                : job?.status === "PENDING"
                  ? "等待识别…"
                  : job?.status === "RUNNING"
                    ? "识别中…"
                    : job?.status === "PARSED"
                      ? "识别完成，请校对"
                      : job?.status === "FAILED"
                        ? "识别失败"
                        : "已保存"}
            </span>
            {job?.layoutType ? <Tag>{job.layoutType} 版式</Tag> : null}
          </div>
          <div className="mt-2 h-0.5 overflow-hidden bg-bg-subtle">
            <div
              className="h-full bg-accent transition-[width] duration-150"
              style={{ width: `${Math.round((job?.progress ?? (uploading ? 0.1 : 0)) * 100)}%` }}
            />
          </div>
        </div>
      ) : null}

      {job?.status === "FAILED" ? (
        <div className="mt-4 rounded-card border border-line px-4 py-4">
          <p className="text-sm font-medium text-text">识别没有完成</p>
          <p className="mt-1 text-sm text-text-2">
            {job.errorMessage ?? "识别服务暂不可用，可先手工录入。"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={retry}>重试</Button>
            {member ? (
              <Button onClick={() => navigate(`/members/${member.id}/reports/new`)}>
                手工录入
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {job?.status === "RUNNING" || job?.status === "PENDING" ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-10 rounded" />
          <Skeleton className="h-10 rounded" />
          <Skeleton className="h-10 rounded" />
        </div>
      ) : null}

      {result ? (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-text-2">
              已识别 {rows.length} 项，其中 {lowConfidence} 项需确认
              {unmatched > 0 ? `，${unmatched} 项待匹配` : ""}。
            </p>
            <div className="flex gap-2">
              <Button onClick={addRow}>添加一行</Button>
              <Button onClick={retry} disabled={applying}>
                重新识别
              </Button>
            </div>
          </div>
          {result.warnings.length > 0 ? (
            <div className="mb-2 rounded border border-line bg-bg-subtle px-3 py-2 text-xs text-text-2">
              {result.warnings.join(" ")}
            </div>
          ) : null}
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="table-base min-w-[900px]">
              <thead>
                <tr>
                  <th scope="col" className="w-56">
                    项目
                  </th>
                  <th scope="col" className="w-28">
                    结果
                  </th>
                  <th scope="col" className="w-32">
                    单位
                  </th>
                  <th scope="col" className="w-48">
                    参考范围
                  </th>
                  <th scope="col" className="w-20">
                    状态
                  </th>
                  <th scope="col" className="w-24">
                    置信度
                  </th>
                  <th scope="col" className="w-16 text-right">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const needsReview = row.confidence < 0.75 || !row.indicatorCode;
                  const indicator = row.indicatorCode
                    ? indicatorMap.get(row.indicatorCode)
                    : undefined;
                  const isText = indicator?.valueType === "TEXT";
                  const flag = isText
                    ? row.flag
                    : flagFor(
                        row.value === null ? "" : String(row.value),
                        row.refLower === null ? "" : String(row.refLower),
                        row.refUpper === null ? "" : String(row.refUpper),
                      );
                  return (
                    <tr
                      key={row.rowId}
                      className={
                        needsReview ? "border-l-2 border-l-line-strong" : undefined
                      }
                    >
                      <td>
                        <Select
                          className="h-8 text-sm"
                          value={row.indicatorCode ?? ""}
                          onChange={(event) => {
                            const code = event.target.value;
                            const selected = indicatorMap.get(code);
                            updateRow(row.rowId, {
                              indicatorCode: code || null,
                              indicatorName: selected?.name ?? null,
                              unit: selected?.defaultUnit ?? row.unit,
                            });
                          }}
                        >
                          <option value="">待匹配：{row.rawName}</option>
                          {(indicators.data?.items ?? []).map((item) => (
                            <option key={item.code} value={item.code}>
                              {item.name}（{item.code}）
                            </option>
                          ))}
                        </Select>
                        <div className="mt-1 flex items-center gap-1">
                          {!row.indicatorCode ? <Tag>待匹配</Tag> : null}
                          {row.indicatorCode && row.confidence < 0.75 ? (
                            <Tag>需确认</Tag>
                          ) : null}
                          <span className="truncate text-2xs text-text-3">
                            {row.rawName}
                          </span>
                        </div>
                      </td>
                      <td>
                        {isText ? (
                          <Input
                            className="h-8 text-sm"
                            value={row.valueText ?? ""}
                            onChange={(event) =>
                              updateRow(row.rowId, {
                                valueText: event.target.value,
                                value: null,
                              })
                            }
                          />
                        ) : (
                          <Input
                            className="h-8 text-right text-sm"
                            inputMode="decimal"
                            value={row.value === null ? "" : String(row.value)}
                            onChange={(event) => {
                              const raw = event.target.value;
                              updateRow(row.rowId, {
                                value: raw.trim() === "" ? null : Number(raw),
                              });
                            }}
                          />
                        )}
                      </td>
                      <td>
                        <Input
                          className="h-8 text-sm"
                          value={row.unit ?? ""}
                          onChange={(event) =>
                            updateRow(row.rowId, { unit: event.target.value })
                          }
                        />
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <Input
                            className="h-8 w-20 text-sm"
                            inputMode="decimal"
                            value={row.refLower === null ? "" : String(row.refLower)}
                            onChange={(event) =>
                              updateRow(row.rowId, {
                                refLower:
                                  event.target.value.trim() === ""
                                    ? null
                                    : Number(event.target.value),
                              })
                            }
                          />
                          <span className="text-text-3">–</span>
                          <Input
                            className="h-8 w-20 text-sm"
                            inputMode="decimal"
                            value={row.refUpper === null ? "" : String(row.refUpper)}
                            onChange={(event) =>
                              updateRow(row.rowId, {
                                refUpper:
                                  event.target.value.trim() === ""
                                    ? null
                                    : Number(event.target.value),
                              })
                            }
                          />
                        </div>
                      </td>
                      <td
                        className={
                          flag === "H"
                            ? "text-sm text-risk-revisit"
                            : flag === "L"
                              ? "text-sm text-risk-attention"
                              : "text-sm text-text-2"
                        }
                      >
                        {flagText(flag)}
                      </td>
                      <td className="text-xs text-text-3">
                        {Math.round(row.confidence * 100)}%
                        <span className="ml-1">{row.page ? `p${row.page}` : ""}</span>
                      </td>
                      <td>
                        <Button
                          variant="text"
                          className="w-full justify-end px-0"
                          onClick={() => removeRow(row.rowId)}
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

          <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-10 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg/95 py-3 backdrop-blur-[2px] md:bottom-0">
            <p className="text-xs text-text-3">
              保存后生成草稿报告；原图与识别结果保留可追溯。
            </p>
            <Button
              variant="primary"
              onClick={() => {
                if (lowConfidence > 0) setConfirmOpen(true);
                else void apply();
              }}
              loading={applying}
            >
              保存归档
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          void apply();
        }}
        title={`有 ${lowConfidence} 项低置信度结果？`}
        description="这些行需要人工核对。确认已查看原图或原始报告后再保存；保存后仍可在草稿中修改。"
        confirmText="已核对，保存"
        loading={applying}
      />
    </>
  );
}
