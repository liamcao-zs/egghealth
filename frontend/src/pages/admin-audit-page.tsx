import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  Button,
  ErrorState,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Tag,
} from "../components/ui";
import { adminApi } from "../lib/api";

const ACTIONS = [
  { value: "", label: "全部动作" },
  { value: "LOGIN", label: "登录" },
  { value: "REPORT_VIEW", label: "查看报告" },
  { value: "FILE_VIEW", label: "查看原文件" },
  { value: "REPORT_DELETE", label: "删除报告" },
  { value: "OCR_UPLOAD", label: "OCR 上传" },
  { value: "OCR_APPLY", label: "OCR 保存" },
  { value: "PLAN_GENERATE", label: "生成计划" },
  { value: "ADMIN_UPDATE", label: "后台变更" },
];

const actionLabels = Object.fromEntries(ACTIONS.map((item) => [item.value, item.label]));

export function AdminAuditPage() {
  const [search, setSearch] = useSearchParams();
  const action = search.get("action") ?? "";
  const from = search.get("from") ?? "";
  const to = search.get("to") ?? "";
  const page = Number(search.get("page") ?? "0");
  const params: Record<string, string> = {
    page: String(page),
    size: "20",
  };
  if (action) params.action = action;
  if (from) params.from = from;
  if (to) params.to = to;

  const stats = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => adminApi.stats(),
  });
  const logs = useQuery({
    queryKey: ["admin", "audit", params],
    queryFn: () => adminApi.audit(params),
  });

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setSearch(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="审计日志"
        description="登录、查看报告、查看原文件、删除与后台变更留痕；日志不记录姓名、指标值或 OCR 原文。"
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["成员", stats.data?.members],
          ["报告", stats.data?.reports],
          ["评估", stats.data?.assessments],
          ["OCR 成功率", stats.data ? `${stats.data.ocrSuccessRate}%` : undefined],
          ["待复核", stats.data?.needsReview],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-card border border-line px-4 py-3">
            <p className="text-xs text-text-3">{label}</p>
            <p className="mt-1 text-3xl font-medium text-text">
              {value ?? (stats.isLoading ? "…" : "—")}
            </p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-text-3">
          动作
          <Select
            className="ml-2 inline-flex w-auto"
            value={action}
            onChange={(event) => update("action", event.target.value)}
            aria-label="筛选审计动作"
          >
            {ACTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-xs text-text-3">
          从
          <Input
            type="date"
            className="ml-2 inline-flex w-auto"
            value={from}
            onChange={(event) => update("from", event.target.value)}
            aria-label="审计开始日期"
          />
        </label>
        <label className="text-xs text-text-3">
          到
          <Input
            type="date"
            className="ml-2 inline-flex w-auto"
            value={to}
            onChange={(event) => update("to", event.target.value)}
            aria-label="审计结束日期"
          />
        </label>
      </div>

      {logs.isLoading ? (
        <Skeleton className="h-64 rounded-card" />
      ) : logs.isError ? (
        <ErrorState
          message="审计日志加载失败。"
          action={<Button onClick={() => void logs.refetch()}>重试</Button>}
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="table-base min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col">时间</th>
                  <th scope="col">动作</th>
                  <th scope="col">资源</th>
                  <th scope="col">结果</th>
                  <th scope="col">IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.data?.items.map((log) => (
                  <tr key={log.id}>
                    <td className="text-xs text-text-3">
                      {log.createdAt.replace("T", " ").slice(0, 19)}
                    </td>
                    <td className="text-text-2">
                      {actionLabels[log.action] ?? log.action}
                    </td>
                    <td className="text-text-2">
                      {log.resourceType}
                      {log.resourceId ? (
                        <span className="ml-1 text-xs text-text-3">
                          {log.resourceId.slice(0, 8)}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <Tag>{log.result}</Tag>
                    </td>
                    <td className="text-xs text-text-3">{log.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {logs.data && logs.data.items.length === 0 ? (
            <p className="mt-3 text-sm text-text-2">没有匹配的审计记录。</p>
          ) : null}
          {logs.data && logs.data.totalPages > 1 ? (
            <div className="mt-4 flex justify-end gap-2 text-sm text-text-2">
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
                {page + 1} / {logs.data.totalPages}
              </span>
              <Button
                disabled={page + 1 >= logs.data.totalPages}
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
      )}
    </>
  );
}
