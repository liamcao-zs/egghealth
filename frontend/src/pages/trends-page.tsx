import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { TrendChart } from "../components/domain/trend-chart";
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Select,
  Skeleton,
} from "../components/ui";
import { useMember } from "../app/member-context";
import { indicatorApi, trendApi } from "../lib/api";
import type { TrendSeries } from "../lib/types";

const RANGE_OPTIONS = [
  { value: "1Y", label: "近一年" },
  { value: "3Y", label: "近三年" },
  { value: "ALL", label: "全部" },
];

function flagLabel(flag: string): string {
  return flag === "H" ? "偏高" : flag === "L" ? "偏低" : flag === "N" ? "正常" : "待确认";
}

export function TrendsPage() {
  const { memberId } = useParams();
  const { members, loading } = useMember();
  const member = members.find((item) => item.id === memberId) ?? null;
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const codes = (search.get("codes") ?? "GLU_FASTING")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean)
    .slice(0, 5);
  const range = search.get("range") ?? "ALL";

  const indicators = useQuery({
    queryKey: ["indicators"],
    queryFn: () => indicatorApi.list({ enabled: true }),
    staleTime: 5 * 60 * 1000,
  });
  const trends = useQuery({
    queryKey: ["trends", memberId, codes.join(","), range],
    queryFn: () => trendApi.get(memberId!, codes, range),
    enabled: Boolean(memberId && member && codes.length > 0),
  });

  const update = (nextCodes: string[], nextRange = range) => {
    const next = new URLSearchParams(search);
    next.set("codes", nextCodes.join(","));
    next.set("range", nextRange);
    setSearch(next, { replace: true });
  };

  if (!loading && !member) {
    return (
      <>
        <PageHeader title="指标趋势" />
        <EmptyState
          title="找不到这个成员"
          description="请从家庭档案重新选择成员。"
          action={<Button onClick={() => navigate("/members")}>返回家庭档案</Button>}
        />
      </>
    );
  }

  const indicatorMap = new Map(
    (indicators.data?.items ?? []).map((item) => [item.code, item]),
  );
  const available = (indicators.data?.items ?? []).filter(
    (item) => !codes.includes(item.code),
  );

  return (
    <>
      <PageHeader
        title="指标趋势"
        description={
          member
            ? `${member.name} · 最多同时看 5 个指标，参考区间与异常点来自已确认报告`
            : undefined
        }
        actions={
          member ? (
            <Button onClick={() => navigate(`/members/${member.id}/reports`)}>
              查看报告
            </Button>
          ) : null
        }
      />

      <div className="eh-card">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <div className="min-w-0 flex-1">
            <p className="mb-1.5 text-xs text-text-2">指标</p>
            <div className="flex flex-wrap items-center gap-2">
              {codes.map((code) => (
                <span key={code} className="eh-chip is-active">
                  {indicatorMap.get(code)?.name ?? code}
                  <button
                    type="button"
                    aria-label={`移除 ${indicatorMap.get(code)?.name ?? code}`}
                    className="ml-0.5 text-text-2 hover:text-text"
                    onClick={() => update(codes.filter((item) => item !== code))}
                  >
                    ×
                  </button>
                </span>
              ))}
              {codes.length < 5 ? (
                <Select
                  className="w-44"
                  value=""
                  aria-label="添加指标"
                  onChange={(event) => {
                    if (event.target.value) update([...codes, event.target.value]);
                  }}
                >
                  <option value="">+ 选择指标</option>
                  {available.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              ) : null}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-text-2">时间范围</p>
            <div className="eh-seg" role="group" aria-label="时间范围">
              {RANGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={range === option.value}
                  onClick={() => update(codes, option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {trends.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-80 rounded-card" />
        </div>
      ) : trends.isError ? (
        <ErrorState
          message="趋势加载失败，请检查网络或指标选择。"
          action={<Button onClick={() => void trends.refetch()}>重试</Button>}
        />
      ) : trends.data && trends.data.series.length > 0 ? (
        <div className="eh-stack-lg">
          {trends.data.series.map((series) => (
            <SeriesSection key={series.indicatorCode} series={series} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="还没有可绘制的数据"
          description="先录入一份已确认的体检报告，再回来查看趋势。"
          action={
            member ? (
              <Button
                variant="primary"
                onClick={() => navigate(`/members/${member.id}/reports/new`)}
              >
                录入报告
              </Button>
            ) : null
          }
        />
      )}
    </>
  );
}

function SeriesSection({ series }: { series: TrendSeries }) {
  return (
    <section className="eh-card eh-card--flush">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="font-hand text-[22px] leading-tight text-text">
            {series.indicatorName}
          </h2>
          <p className="mt-0.5 text-xs text-text-2">
            {series.unit}
            {series.points.length > 0 ? ` · ${series.points.length} 次采样` : ""}
          </p>
        </div>
        {series.points.length > 0 ? (
          <div className="text-right">
            <p className="data-font text-[30px] font-semibold leading-none text-text">
              {series.summary.latest}
              <span className="ml-1 text-sm font-normal text-text-2">{series.unit}</span>
            </p>
            <p className="mt-1 text-xs text-text-3">{series.summary.latestDate}</p>
          </div>
        ) : null}
      </div>

      <div className="px-3 pb-3 pt-4 sm:px-5">
        {series.points.length > 0 ? (
          <>
            <TrendChart series={series} height={300} />
            <p className="mt-3 text-sm leading-6 text-text-2">{series.summary.text}</p>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-text-2">{series.summary.text}</p>
        )}
      </div>

      {series.points.length > 0 ? (
        <details className="border-t border-line px-5">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-xs text-text-2 [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true">›</span> 查看数据表
          </summary>
          <div className="overflow-x-auto pb-4">
            <table className="eh-report-table min-w-[520px]">
              <thead>
                <tr>
                  <th scope="col">日期</th>
                  <th scope="col" className="text-right">值</th>
                  <th scope="col">参考范围</th>
                  <th scope="col">状态</th>
                </tr>
              </thead>
              <tbody>
                {[...series.points].reverse().map((point, index) => (
                  <tr key={`${point.date}-${index}`}>
                    <td className="data-font">{point.date}</td>
                    <td className="text-right">
                      <span className="data-font font-medium text-text">
                        {point.value} {series.unit}
                      </span>
                    </td>
                    <td className="data-font">
                      {point.refLower ?? "—"}–{point.refUpper ?? "—"}
                    </td>
                    <td
                      className={
                        point.flag === "H"
                          ? "text-risk-revisit"
                          : point.flag === "L"
                            ? "text-risk-attention"
                            : "text-text-2"
                      }
                    >
                      {flagLabel(point.flag)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}

      <div className="border-t border-line px-5 py-2.5 text-2xs text-text-2">
        趋势线按原始测量值连接；单次异常保留原点，便于对照报告。
      </div>
    </section>
  );
}
