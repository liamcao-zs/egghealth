import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { RiskBadge } from "../components/domain/common";
import {
  Button,
  ConfirmDialog,
  ErrorState,
  InlineError,
  PageHeader,
  Skeleton,
  Tag,
} from "../components/ui";
import { ApiError, reportApi } from "../lib/api";
import type { ReportMetric } from "../lib/types";
import {
  categoryLabels,
  formatDate,
  reportStatusLabels,
  reportTypeLabels,
  sourceLabels,
} from "../lib/utils";

const categoryOrder = ["BLOOD", "LIVER", "RENAL", "GLUCOSE", "LIPID", "URINE", "VITAL", "OTHER"];

const flagLabel: Record<string, string> = {
  H: "偏高",
  L: "偏低",
  N: "正常",
  UNKNOWN: "待确认",
};

export function ReportDetailPage() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [fileLoading, setFileLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const report = useQuery({
    queryKey: ["report", reportId],
    queryFn: () => reportApi.get(reportId!),
    enabled: Boolean(reportId),
  });

  if (report.isLoading) {
    return (
      <>
        <PageHeader title="报告详情" />
        <Skeleton className="h-64 rounded-card" />
      </>
    );
  }
  if (report.isError || !report.data) {
    return (
      <>
        <PageHeader title="报告详情" />
        <ErrorState
          message="报告加载失败，或已被删除。"
          action={<Button onClick={() => navigate("/members")}>返回家庭档案</Button>}
        />
      </>
    );
  }

  const data = report.data;
  const groups = categoryOrder
    .map((category) => ({
      category,
      items: data.metrics.filter((metric) => metric.category === category),
    }))
    .filter((group) => group.items.length > 0);

  const handleConfirm = async () => {
    setWorking(true);
    setError(null);
    try {
      const result = await reportApi.confirm(data.id);
      await queryClient.invalidateQueries({ queryKey: ["report", data.id] });
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      await queryClient.invalidateQueries({ queryKey: ["memberSummary", data.memberId] });
      await queryClient.invalidateQueries({
        queryKey: ["latestAssessment", data.memberId],
      });
      setConfirmOpen(false);
      if (result.assessmentId) {
        navigate(`/members/${data.memberId}/risk`);
        return;
      }
      await report.refetch();
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "确认失败，请稍后重试。",
      );
    } finally {
      setWorking(false);
    }
  };

  const handleDelete = async () => {
    setWorking(true);
    setError(null);
    try {
      await reportApi.remove(data.id, data.status === "CONFIRMED");
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      await queryClient.invalidateQueries({ queryKey: ["memberSummary", data.memberId] });
      await queryClient.invalidateQueries({
        queryKey: ["latestAssessment", data.memberId],
      });
      navigate("/members", { replace: true });
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "删除失败，请稍后重试。",
      );
    } finally {
      setWorking(false);
    }
  };

  const handleRevise = async () => {
    setWorking(true);
    setError(null);
    try {
      const revision = await reportApi.revise(data.id);
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      navigate(`/reports/${revision.id}/edit`);
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "创建修订版失败。",
      );
    } finally {
      setWorking(false);
    }
  };

  const handleFile = async () => {
    setFileLoading(true);
    setError(null);
    try {
      const blob = await reportApi.file(data.id);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "原文件打开失败。",
      );
    } finally {
      setFileLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="报告详情"
        description={`${formatDate(data.examDate)} · ${data.institution ?? "机构未记录"} · ${
          sourceLabels[data.source] ?? data.source
        }`}
        actions={
          <>
            {data.status === "DRAFT" ? (
              <Button onClick={() => navigate(`/reports/${data.id}/edit`)}>编辑草稿</Button>
            ) : (
              <Button onClick={handleRevise} loading={working}>
                创建修订版
              </Button>
            )}
            {data.fileMime ? (
              <Button onClick={handleFile} loading={fileLoading}>
                查看原文件
              </Button>
            ) : null}
            {data.status === "DRAFT" ? (
              <Button variant="primary" onClick={() => setConfirmOpen(true)}>
                确认归档
              </Button>
            ) : null}
            <Button onClick={() => setDeleteOpen(true)}>删除</Button>
          </>
        }
      />

      {error ? <InlineError message={error} /> : null}

      {data.needsReview ? (
        <div className="mb-4 rounded-card border border-line bg-bg-subtle px-4 py-3 text-sm text-text-2">
          本次有识别结果需要复核。已保留风险级别，但建议核对原图或原始报告。
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-2">
            <span>{reportTypeLabels[data.reportType ?? "GENERAL"] ?? data.reportType}</span>
            <span aria-hidden="true">｜</span>
            <span>{data.metricCount} 项指标</span>
            <span aria-hidden="true">｜</span>
            <span>{data.abnormalCount} 项异常</span>
            <span aria-hidden="true">｜</span>
            <Tag>{reportStatusLabels[data.status] ?? data.status}</Tag>
            {data.overallLevel ? <RiskBadge level={data.overallLevel} /> : <Tag>未评估</Tag>}
          </div>

          <div className="space-y-6">
            {groups.map((group) => (
              <section key={group.category} aria-labelledby={`detail-${group.category}`}>
                <h2
                  id={`detail-${group.category}`}
                  className="mb-2 text-sm font-medium text-text-2"
                >
                  {categoryLabels[group.category] ?? group.category}
                </h2>
                <div className="overflow-x-auto rounded-card border border-line">
                  <table className="table-base min-w-[680px]">
                    <thead>
                      <tr>
                        <th scope="col">项目</th>
                        <th scope="col" className="text-right">
                          结果
                        </th>
                        <th scope="col">单位</th>
                        <th scope="col">参考范围</th>
                        <th scope="col">状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((metric) => (
                        <MetricRow key={metric.id} metric={metric} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-card border border-line p-4">
            <p className="text-sm font-medium text-text">报告信息</p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-text-3">体检日期</dt>
                <dd className="text-text-2">{data.examDate}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-text-3">来源</dt>
                <dd className="text-text-2">{sourceLabels[data.source] ?? data.source}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-text-3">状态</dt>
                <dd className="text-text-2">
                  {reportStatusLabels[data.status] ?? data.status}
                </dd>
              </div>
              {data.confirmedAt ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-text-3">确认时间</dt>
                  <dd className="text-text-2">{formatDate(data.confirmedAt)}</dd>
                </div>
              ) : null}
            </dl>
            {data.note ? (
              <p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-text-2">
                {data.note}
              </p>
            ) : null}
          </div>

          <div className="rounded-card border border-line p-4">
            <p className="text-sm font-medium text-text">风险评估</p>
            {data.assessmentId ? (
              <div className="mt-2 space-y-2">
                <RiskBadge level={data.overallLevel} />
                <button
                  type="button"
                  className="block text-sm text-accent hover:underline hover:underline-offset-2"
                  onClick={() => navigate(`/members/${data.memberId}/risk`)}
                >
                  查看风险分级与判定依据
                </button>
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm text-text-2">
                  {data.status === "CONFIRMED"
                    ? "这份报告尚未生成评估。"
                    : "确认归档后触发风险评估。"}
                </p>
                {data.status === "CONFIRMED" ? (
                  <Button
                    className="mt-2"
                    onClick={async () => {
                      setWorking(true);
                      try {
                        await reportApi.assess(data.id);
                        await report.refetch();
                      } catch (apiError) {
                        setError(
                          apiError instanceof ApiError
                            ? apiError.problem.detail
                            : "评估失败。",
                        );
                      } finally {
                        setWorking(false);
                      }
                    }}
                    loading={working}
                  >
                    重新评估
                  </Button>
                ) : null}
              </>
            )}
          </div>

          <p className="text-xs leading-5 text-text-3">
            本系统用于健康信息整理与风险提示，不构成诊断或治疗建议。
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="确认归档这份报告？"
        description="确认后报告只读，并触发风险评估。"
        confirmText="确认归档"
        loading={working}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="删除这份报告？"
        description="报告指标、原文件与关联评估会一并删除，且不可撤销。"
        loading={working}
      />
    </>
  );
}

function MetricRow({ metric }: { metric: ReportMetric }) {
  const [expanded, setExpanded] = useState(false);
  const hasSource =
    Boolean(metric.evidence) ||
    metric.sourcePage !== null ||
    (metric.ocrConfidence !== null && metric.ocrConfidence < 1);
  const tone =
    metric.flag === "H"
      ? "border-risk-revisit"
      : metric.flag === "L"
        ? "border-risk-attention"
        : "border-transparent";
  const flagTone =
    metric.flag === "H"
      ? "text-risk-revisit"
      : metric.flag === "L"
        ? "text-risk-attention"
        : metric.flag === "N"
          ? "text-text-2"
          : "text-text-3";
  return (
    <>
      <tr>
        <td className={`border-l-2 ${tone}`}>
          <p className="text-sm text-text">{metric.indicatorName}</p>
          <p className="text-2xs text-text-3">{metric.indicatorCode}</p>
          {hasSource ? (
            <button
              type="button"
              className="mt-0.5 text-2xs text-text-3 hover:text-text-2"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
            >
              {expanded ? "收起来源" : "查看来源"}
            </button>
          ) : null}
        </td>
        <td className="text-right font-medium text-text">{metric.displayValue}</td>
        <td className="text-text-2">{metric.unit || "—"}</td>
        <td className="text-text-2">{metric.refText ?? "待维护"}</td>
        <td className={`text-sm ${flagTone}`}>{flagLabel[metric.flag] ?? metric.flag}</td>
      </tr>
      {expanded ? (
        <tr>
          <td colSpan={5} className="bg-bg-subtle text-xs leading-5 text-text-2">
            {metric.sourcePage ? <p>页码：{metric.sourcePage}</p> : null}
            {metric.ocrConfidence !== null ? (
              <p>OCR 置信度：{Math.round(metric.ocrConfidence * 100)}%</p>
            ) : null}
            {metric.evidence ? <p>原文：{metric.evidence}</p> : null}
            {metric.corrected ? <p>该行经过人工修正。</p> : null}
          </td>
        </tr>
      ) : null}
    </>
  );
}
