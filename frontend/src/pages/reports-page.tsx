import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MemberAvatar, RiskBadge } from "../components/domain/common";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  InlineError,
  Input,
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
      setDeleting(null);
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "删除失败，请稍后重试。",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="报告"
        description={
          member
            ? `${member.name} · 共 ${reports.data?.total ?? member.reportCount} 份报告`
            : "按日期倒序查看体检报告。"
        }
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

      {member ? (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-2">
            <MemberAvatar name={member.name} size={28} />
            <span className="text-sm text-text-2">{member.name}</span>
          </div>
          <label className="text-xs text-text-3">
            来源
            <Select
              className="ml-2 inline-flex w-auto"
              value={source}
              onChange={(event) => setFilter("source", event.target.value)}
              aria-label="筛选来源"
            >
              <option value="">全部</option>
              <option value="MANUAL">手工</option>
              <option value="OCR">OCR</option>
            </Select>
          </label>
          <label className="text-xs text-text-3">
            状态
            <Select
              className="ml-2 inline-flex w-auto"
              value={status}
              onChange={(event) => setFilter("status", event.target.value)}
              aria-label="筛选状态"
            >
              <option value="">全部</option>
              <option value="DRAFT">草稿</option>
              <option value="CONFIRMED">已确认</option>
            </Select>
          </label>
          <label className="text-xs text-text-3">
            类型
            <Select
              className="ml-2 inline-flex w-auto"
              value={reportType}
              onChange={(event) => setFilter("type", event.target.value)}
              aria-label="筛选报告类型"
            >
              <option value="">全部</option>
              {Object.entries(reportTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <label className="text-xs text-text-3">
            从
            <Input
              type="date"
              className="ml-2 inline-flex w-auto"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => setFilter("from", event.target.value)}
              aria-label="开始日期"
            />
          </label>
          <label className="text-xs text-text-3">
            到
            <Input
              type="date"
              className="ml-2 inline-flex w-auto"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => setFilter("to", event.target.value)}
              aria-label="结束日期"
            />
          </label>
        </div>
      ) : null}

      {error ? <InlineError message={error} /> : null}

      {reports.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 rounded-card" />
          <Skeleton className="h-12 rounded-card" />
          <Skeleton className="h-12 rounded-card" />
        </div>
      ) : reports.isError ? (
        <ErrorState
          message="报告列表加载失败，请检查网络后重试。"
          action={<Button onClick={() => void reports.refetch()}>重试</Button>}
        />
      ) : reports.data && reports.data.items.length > 0 ? (
        <>
          <div className="overflow-hidden rounded-card border border-line">
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">体检日期</th>
                  <th scope="col" className="hidden sm:table-cell">
                    机构
                  </th>
                  <th scope="col" className="text-right">
                    指标
                  </th>
                  <th scope="col" className="text-right">
                    异常
                  </th>
                  <th scope="col" className="hidden md:table-cell">
                    来源
                  </th>
                  <th scope="col">状态</th>
                  <th scope="col">风险</th>
                  <th scope="col" className="text-right">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody>
                {reports.data.items.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <button
                        type="button"
                        className="text-sm font-medium text-text hover:underline hover:underline-offset-2"
                        onClick={() => navigate(`/reports/${report.id}`)}
                      >
                        {report.examDate}
                      </button>
                    </td>
                    <td className="hidden max-w-[220px] truncate text-text-2 sm:table-cell">
                      {report.institution ?? "—"}
                    </td>
                    <td className="text-right text-text-2">{report.metricCount}</td>
                    <td className="text-right text-text-2">{report.abnormalCount}</td>
                    <td className="hidden md:table-cell">
                      <Tag>{sourceLabels[report.source] ?? report.source}</Tag>
                    </td>
                    <td>
                      <Tag>{reportStatusLabels[report.status] ?? report.status}</Tag>
                    </td>
                    <td>
                      {report.overallLevel ? (
                        <RiskBadge level={report.overallLevel} />
                      ) : (
                        <Tag>未评估</Tag>
                      )}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="text"
                          onClick={() => navigate(`/reports/${report.id}`)}
                        >
                          查看
                        </Button>
                        <Button variant="text" onClick={() => setDeleting(report.id)}>
                          删除
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {reports.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-end gap-2 text-sm text-text-2">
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
              <span>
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
        </>
      ) : (
        <EmptyState
          title="还没有体检报告"
          description="上传第一份，或手动录入。OCR 不可用时可先手工录入。"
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
      <p className="mt-6 text-xs text-text-3">
        指标分组：{Object.values(categoryLabels).join(" / ")}。
      </p>
    </>
  );
}
