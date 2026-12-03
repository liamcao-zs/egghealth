import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { RiskBadge } from "../components/domain/common";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  InlineError,
  PageHeader,
  Select,
  Skeleton,
  Tag,
} from "../components/ui";
import { useMember } from "../app/member-context";
import { ApiError, reportApi } from "../lib/api";
import {
  categoryLabels,
  reportStatusLabels,
  reportTypeLabels,
  sourceLabels,
} from "../lib/utils";

export function ReportsPage() {
  const { memberId } = useParams();
  const { members, loading: membersLoading } = useMember();
  const member = members.find((item) => item.id === memberId) ?? null;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useSearchParams();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status = search.get("status") ?? "";
  const source = search.get("source") ?? "";
  const reportType = search.get("type") ?? "";
  const dateFrom = search.get("from") ?? "";
  const dateTo = search.get("to") ?? "";
  const page = Number(search.get("page") ?? "0");

  const params: Record<string, string> = { page: String(page), size: "20" };
  if (status) params.status = status;
  if (source) params.source = source;
  if (reportType) params.reportType = reportType;
  if (dateFrom) params.from = dateFrom;
  if (dateTo) params.to = dateTo;

  const reports = useQuery({
    queryKey: ["reports", memberId, params],
    queryFn: () => reportApi.list(memberId!, params),
    enabled: Boolean(memberId && member),
  });

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setSearch(next, { replace: true });
  };

  if (!membersLoading && !member) {
    return (
      <>
        <PageHeader title="报告" />
        <EmptyState
          title="找不到这个成员"
          description="成员可能已删除，或链接不属于当前账号。"
          action={<Button onClick={() => navigate("/members")}>返回家庭档案</Button>}
        />
      </>
    );
  }

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await reportApi.remove(deleting, true);
      await queryClient.invalidateQueries({ queryKey: ["reports", memberId] });
      await queryClient.invalidateQueries({ queryKey: ["memberSummary", memberId] });
      setDeleting(null);
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "删除失败，请稍后重试。",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const items = reports.data?.items ?? [];
  const filtered = Boolean(status || source || reportType || dateFrom || dateTo);

  return (
    <>
      <PageHeader
        title="检查报告"
        description={member ? `${member.name}的体检记录，按日期倒序` : undefined}
        actions={
          member ? (
            <>
              <Button onClick={() => navigate(`/members/${member.id}/reports/ocr`)}>
                拍照识别
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate(`/members/${member.id}/reports/new`)}
              >
                录入报告
              </Button>
            </>
          ) : null
        }
      />

      <div className="eh-toolbar">
        <div className="eh-chips" role="group" aria-label="按状态筛选">
          {[
            { value: "", label: "全部" },
            { value: "CONFIRMED", label: "已确认" },
            { value: "DRAFT", label: "草稿" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              className={`eh-chip ${status === item.value ? "is-active" : ""}`}
              aria-pressed={status === item.value}
              onClick={() => setFilter("status", item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="text-xs text-text-2">
          <span className="sr-only">来源</span>
          <Select
            className="w-auto"
            value={source}
            onChange={(event) => setFilter("source", event.target.value)}
            aria-label="筛选来源"
          >
            <option value="">全部来源</option>
            <option value="MANUAL">手工</option>
            <option value="OCR">OCR</option>
          </Select>
        </label>
        <label className="text-xs text-text-2">
          <span className="sr-only">类型</span>
          <Select
            className="w-auto"
            value={reportType}
            onChange={(event) => setFilter("type", event.target.value)}
            aria-label="筛选报告类型"
          >
            <option value="">全部类型</option>
            {Object.entries(reportTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <div className="eh-toolbar-end">
          <label className="text-xs text-text-2">
            <span className="sr-only">开始日期</span>
            <input
              type="date"
              className="input-base w-auto"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => setFilter("from", event.target.value)}
              aria-label="开始日期"
            />
          </label>
          <span className="text-xs text-text-3">至</span>
          <label className="text-xs text-text-2">
            <span className="sr-only">结束日期</span>
            <input
              type="date"
              className="input-base w-auto"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => setFilter("to", event.target.value)}
              aria-label="结束日期"
            />
          </label>
          {filtered ? (
            <Button variant="text" onClick={() => setSearch(new URLSearchParams(), { replace: true })}>
              清除筛选
            </Button>
          ) : null}
        </div>
      </div>

      {error ? <InlineError message={error} /> : null}

      {reports.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 rounded-card" />
          <Skeleton className="h-14 rounded-card" />
          <Skeleton className="h-14 rounded-card" />
        </div>
      ) : reports.isError ? (
        <ErrorState
          message="报告列表加载失败，请检查网络后重试。"
          action={<Button onClick={() => void reports.refetch()}>重试</Button>}
        />
      ) : items.length > 0 ? (
        <section className="eh-card eh-card--flush">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="text-sm text-text-2">
              共 <span className="data-font text-text">{reports.data?.total ?? items.length}</span>{" "}
              份报告
            </p>
            <p className="text-xs text-text-2">
              {filtered ? "已应用筛选" : "全部记录"}
            </p>
          </div>

          <div className="overflow-x-auto eh-reports-table">
            <table className="eh-report-table">
              <thead>
                <tr>
                  <th scope="col">体检日期 / 机构</th>
                  <th scope="col" className="text-right">指标</th>
                  <th scope="col" className="text-right">异常</th>
                  <th scope="col">来源</th>
                  <th scope="col">状态</th>
                  <th scope="col">风险</th>
                  <th scope="col" className="text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {items.map((report) => (
                  <tr key={report.id}>
                    <td className="report-name">
                      <button
                        type="button"
                        className="name text-left"
                        onClick={() => navigate(`/reports/${report.id}`)}
                      >
                        {report.examDate}
                      </button>
                      <span className="meta">{report.institution ?? "未填写机构"}</span>
                    </td>
                    <td className="text-right data-font">{report.metricCount}</td>
                    <td className="text-right">
                      <span
                        className={`data-font ${report.abnormalCount > 0 ? "count-anomaly" : "count-anomaly is-zero"}`}
                      >
                        {report.abnormalCount}
                      </span>
                    </td>
                    <td>
                      <Tag>{sourceLabels[report.source] ?? report.source}</Tag>
                    </td>
                    <td>
                      <Tag tone={report.status === "CONFIRMED" ? "accent" : "neutral"}>
                        {reportStatusLabels[report.status] ?? report.status}
                      </Tag>
                    </td>
                    <td>
                      {report.overallLevel ? (
                        <RiskBadge level={report.overallLevel} />
                      ) : (
                        <Tag>未评估</Tag>
                      )}
                    </td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className="link"
                          onClick={() => navigate(`/reports/${report.id}`)}
                        >
                          查看
                        </button>
                        <button
                          type="button"
                          className="link text-risk-doctor"
                          onClick={() => setDeleting(report.id)}
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="eh-report-cards">
            {items.map((report) => (
              <article key={report.id} className="eh-report-card">
                <div className="top">
                  <span className="date">{report.examDate}</span>
                  {report.overallLevel ? (
                    <RiskBadge level={report.overallLevel} />
                  ) : (
                    <Tag>未评估</Tag>
                  )}
                  <Tag tone={report.status === "CONFIRMED" ? "accent" : "neutral"}>
                    {reportStatusLabels[report.status] ?? report.status}
                  </Tag>
                </div>
                <p className="meta">{report.institution ?? "未填写机构"}</p>
                <div className="foot">
                  <span className="meta">
                    {report.metricCount} 项指标 · 异常{" "}
                    <span className={report.abnormalCount > 0 ? "text-risk-doctor" : ""}>
                      {report.abnormalCount}
                    </span>
                  </span>
                  <Button
                    variant="text"
                    className="ml-auto"
                    onClick={() => navigate(`/reports/${report.id}`)}
                  >
                    查看 ›
                  </Button>
                  <Button variant="text" onClick={() => setDeleting(report.id)}>
                    删除
                  </Button>
                </div>
              </article>
            ))}
          </div>

          {reports.data && reports.data.totalPages > 1 ? (
            <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-3 text-sm text-text-2">
              <Button
                disabled={page <= 0}
                onClick={() => {
                  const next = new URLSearchParams(search);
                  next.set("page", String(page - 1));
                  setSearch(next);
                }}
              >
                上一页
              </Button>
              <span className="data-font">
                {page + 1} / {reports.data.totalPages}
              </span>
              <Button
                disabled={page + 1 >= reports.data.totalPages}
                onClick={() => {
                  const next = new URLSearchParams(search);
                  next.set("page", String(page + 1));
                  setSearch(next);
                }}
              >
                下一页
              </Button>
            </div>
          ) : null}
        </section>
      ) : (
        <EmptyState
          title={filtered ? "没有符合条件的报告" : "还没有体检报告"}
          description={
            filtered
              ? "换一组筛选条件，或清除筛选查看全部记录。"
              : "上传第一份，或手动录入。OCR 不可用时可先手工录入。"
          }
          action={
            member ? (
              <>
                <Button
                  variant="primary"
                  onClick={() => navigate(`/members/${member.id}/reports/new`)}
                >
                  手动录入
                </Button>
                <Button onClick={() => navigate(`/members/${member.id}/reports/ocr`)}>
                  拍照识别
                </Button>
              </>
            ) : null
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="删除这份报告？"
        description="报告指标、原文件与关联评估会一并删除，且不可撤销。"
        loading={deleteLoading}
      />
      <p className="eh-disclaimer">
        指标分组：{Object.values(categoryLabels).join(" / ")}。
      </p>
    </>
  );
}
