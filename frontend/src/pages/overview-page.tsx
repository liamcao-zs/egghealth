import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { MemberAvatar, RiskBadge } from "../components/domain/common";
import { Button, EmptyState, ErrorState, Skeleton, Tag } from "../components/ui";
import { useMember } from "../app/member-context";
import { assessmentApi, memberApi, reportApi } from "../lib/api";
import { ageLabel, relationLabels, riskLabels, sexLabels } from "../lib/utils";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

function ReportFigure() {
  return (
    <svg
      className="eh-hero-figure"
      viewBox="0 0 200 150"
      role="img"
      aria-label="一张画着折线的体检报告"
    >
      <g transform="rotate(-2 100 75)">
        <rect x="18" y="8" width="154" height="126" rx="5" fill="#fffdf6" stroke="#d8cfbe" />
        <rect x="30" y="20" width="42" height="6" rx="2" fill="#e3daca" />
        <rect x="30" y="33" width="82" height="3" rx="1.5" fill="#ede6d6" />
        <rect x="30" y="40" width="66" height="3" rx="1.5" fill="#ede6d6" />
        <rect x="30" y="52" width="128" height="46" rx="3" fill="#f6f1e6" stroke="#e3daca" />
        <path d="M42 86 L64 78 L86 81 L108 66 L132 61 L150 48" fill="none" stroke="#10695c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="108" cy="66" r="3" fill="#fffdf6" stroke="#10695c" strokeWidth="1.5" />
        <circle cx="132" cy="61" r="3" fill="#fffdf6" stroke="#8f3d14" strokeWidth="1.5" />
        <rect x="40" y="90" width="36" height="3" rx="1.5" fill="#e3daca" />
        <rect x="30" y="108" width="54" height="3" rx="1.5" fill="#ede6d6" />
        <rect x="30" y="115" width="84" height="3" rx="1.5" fill="#ede6d6" />
        <g opacity="0.9" transform="rotate(6 152 108)">
          <circle cx="152" cy="108" r="16" fill="none" stroke="#a32b22" strokeWidth="1.5" />
          <circle cx="152" cy="108" r="12" fill="none" stroke="#a32b22" strokeWidth="0.7" />
          <path d="M145 108h14M152 101v14" stroke="#a32b22" strokeWidth="0.7" opacity="0.5" />
        </g>
      </g>
    </svg>
  );
}

export function OverviewPage() {
  const { currentMember, loading, refetch } = useMember();
  const navigate = useNavigate();
  const summary = useQuery({
    queryKey: ["memberSummary", currentMember?.id],
    queryFn: () => memberApi.summary(currentMember!.id),
    enabled: Boolean(currentMember),
  });
  const assessment = useQuery({
    queryKey: ["latestAssessment", currentMember?.id],
    queryFn: () => assessmentApi.latest(currentMember!.id),
    enabled: Boolean(currentMember),
    retry: false,
  });
  const reports = useQuery({
    queryKey: ["recentReports", currentMember?.id],
    queryFn: () => reportApi.list(currentMember!.id, { page: "0", size: "4" }),
    enabled: Boolean(currentMember),
  });

  if (loading) {
    return <Skeleton className="h-72 rounded-card" />;
  }

  if (!currentMember) {
    return (
      <>
        <div className="eh-page-head">
          <div className="eh-head-copy">
            <p className="eyebrow">家庭档案 / 概览</p>
            <h1>概览</h1>
          </div>
        </div>
        <EmptyState
          title="还没有家庭成员"
          description="先建立成员档案，再录入第一份体检报告。"
          action={
            <Button variant="primary" onClick={() => navigate("/members")}>
              添加成员
            </Button>
          }
        />
      </>
    );
  }

  const latest = summary.data?.latestAssessment;
  const latestReport = summary.data?.latestReport;
  const counts = assessment.data?.summary;
  const topFinding = assessment.data?.findings[0];
  const planToday = summary.data?.planToday;

  const headline = (() => {
    if (!summary.data) return "正在翻开这本小册子……";
    if (!latestReport) return "先收进第一份体检报告。";
    if (latest?.critical || (counts && counts.seeDoctor > 0)) {
      return `有 ${counts?.seeDoctor ?? 1} 项需要尽快就医。`;
    }
    if (counts && counts.revisit > 0) return `有 ${counts.revisit} 项建议安排复查。`;
    if (counts && counts.attention > 0) return `有 ${counts.attention} 项值得留意。`;
    if (latest) return "这次检查没有需要处理的提示。";
    return "报告已收好，等待风险评估。";
  })();

  const heroAlert = Boolean(latest?.critical || (counts && counts.seeDoctor > 0));
  const today = new Date().toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  const todo: Array<{ title: string; sub: string; to: string; cta: string }> = [];
  if (!latestReport) {
    todo.push({
      title: "录入第一份体检报告",
      sub: "拍照识别或逐项手工录入",
      to: `/members/${currentMember.id}/reports/new`,
      cta: "去录入",
    });
  }
  if (assessment.data && counts && counts.seeDoctor + counts.revisit > 0) {
    todo.push({
      title: topFinding ? `查看「${topFinding.indicatorName ?? "本次报告"}」的判定依据` : "查看风险判定依据",
      sub: `${riskLabels[assessment.data.overallLevel] ?? assessment.data.overallLevel} · 置信度 ${Math.round(assessment.data.confidence * 100)}%`,
      to: `/members/${currentMember.id}/risk`,
      cta: "去查看",
    });
  }
  if (planToday && planToday.total > planToday.done) {
    todo.push({
      title: "完成今天的计划",
      sub: `还剩 ${planToday.total - planToday.done} 项：饮食与运动`,
      to: `/members/${currentMember.id}/plan`,
      cta: "去打卡",
    });
  }
  if (latestReport) {
    todo.push({
      title: "对照参考区间看看趋势",
      sub: "异常点会同时标出文字状态",
      to: `/members/${currentMember.id}/trends`,
      cta: "看趋势",
    });
  }
  if (todo.length < 3) {
    todo.push({
      title: "翻翻指标解释",
      sub: "复查准备、指标含义与常见疑问",
      to: "/knowledge",
      cta: "去阅读",
    });
  }

  return (
    <>
      <section className={`eh-hero ${heroAlert ? "is-alert" : ""}`}>
        <div className="min-w-0">
          <p className="greet">
            {greeting()}，{currentMember.name} · {today}
          </p>
          <h2>{headline}</h2>
          <p className="hero-note">
            {latestReport
              ? `${currentMember.reportCount} 份报告，最近一次是 ${latestReport.examDate}。`
              : "拍照或手工录入都可以，确认归档后自动生成风险提示。"}
          </p>
          <div className="hero-actions">
            {latestReport ? (
              <Button
                variant="primary"
                onClick={() => navigate(`/members/${currentMember.id}/risk`)}
              >
                查看风险依据
                <span aria-hidden="true">›</span>
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => navigate(`/members/${currentMember.id}/reports/new`)}
              >
                录入报告
              </Button>
            )}
            {latestReport ? (
              <Button onClick={() => navigate(`/reports/${latestReport.id}`)}>
                打开最近报告
              </Button>
            ) : (
              <Button onClick={() => navigate(`/members/${currentMember.id}/reports/ocr`)}>
                拍照识别
              </Button>
            )}
          </div>
        </div>
        <ReportFigure />
      </section>

      <section className="eh-kpi-grid" aria-label="档案摘要">
        <div className="eh-kpi">
          <p className="kpi-label">报告</p>
          <p className="kpi-value">
            {summary.data?.counts.reports ?? currentMember.reportCount}
            <span className="unit">份</span>
          </p>
          <p className="kpi-foot">
            {latestReport ? `最近 ${latestReport.examDate}` : "还没有归档报告"}
          </p>
        </div>
        <div className="eh-kpi">
          <p className="kpi-label">异常指标</p>
          <p className="kpi-value">
            {latestReport?.abnormalCount ?? 0}
            <span className="unit">项</span>
          </p>
          <p className="kpi-foot">
            {latestReport ? `共 ${latestReport.metricCount} 项指标` : "等待第一份报告"}
          </p>
        </div>
        <div className={`eh-kpi ${heroAlert ? "is-alert" : ""}`}>
          <p className="kpi-label">风险提示</p>
          <p className="kpi-value">
            {counts ? counts.seeDoctor + counts.revisit + counts.attention : 0}
            <span className="unit">项</span>
          </p>
          <p className="kpi-foot">
            {counts
              ? `就医 ${counts.seeDoctor} · 复查 ${counts.revisit} · 关注 ${counts.attention}`
              : "确认报告后生成"}
          </p>
        </div>
        <div className="eh-kpi">
          <p className="kpi-label">今日计划</p>
          <p className="kpi-value">
            {planToday ? planToday.done : 0}
            <span className="unit">/ {planToday?.total ?? 0}</span>
          </p>
          <p className="kpi-foot">
            {summary.data?.counts.plans
              ? `共 ${summary.data.counts.plans} 周计划`
              : "还没有生成计划"}
          </p>
        </div>
      </section>

      {summary.isError ? (
        <ErrorState
          message="摘要加载失败，请检查网络后重试。"
          action={<Button onClick={() => void refetch()}>重试</Button>}
        />
      ) : null}

      <section className="eh-overview-grid">
        <div className="eh-card">
          <div className="eh-card-head">
            <h2>接下来</h2>
            <span className="aside ml-auto self-center text-xs text-text-2">
              {todo.length} 件
            </span>
          </div>
          <div className="eh-next-list">
            {todo.slice(0, 4).map((item, index) => (
              <div key={`${item.to}-${index}`} className="eh-next-item">
                <span className="eh-next-num">{index + 1}</span>
                <div className="eh-next-copy">
                  <span className="t">{item.title}</span>
                  <span className="s">{item.sub}</span>
                </div>
                <Button variant="text" onClick={() => navigate(item.to)}>
                  {item.cta} ›
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="eh-stack-md">
          <div className="eh-sticky-note">
            <span className="eh-tape" aria-hidden="true" />
            <div className="flex items-start gap-3">
              <MemberAvatar name={currentMember.name} size={42} />
              <div className="min-w-0">
                <p className="text-xs text-text-2">当前成员</p>
                <p className="font-hand text-lg leading-tight text-text">
                  {currentMember.name}
                </p>
                <p className="text-xs text-text-2">
                  {relationLabels[currentMember.relation] ?? currentMember.relation} ·{" "}
                  {sexLabels[currentMember.sex] ?? currentMember.sex} ·{" "}
                  {ageLabel(currentMember.age)}
                  {currentMember.bmi !== null ? ` · BMI ${currentMember.bmi}` : ""}
                </p>
              </div>
              {latest ? (
                <span className="ml-auto">
                  <RiskBadge level={latest.overallLevel} />
                </span>
              ) : (
                <span className="ml-auto">
                  <Tag>未评估</Tag>
                </span>
              )}
            </div>
            <div className="mt-3 border-t border-dashed border-line-strong/60 pt-3">
              <p className="text-sm leading-6 text-text-2">
                {latestReport
                  ? `最近一次体检：${latestReport.examDate}，${latestReport.metricCount} 项指标。`
                  : "还没有体检报告。录入后这里会显示最近一次检查。"}
              </p>
              <Link
                to="/members"
                className="mt-1 inline-block text-xs text-accent-ink underline underline-offset-2"
              >
                切换家庭成员
              </Link>
            </div>
          </div>

          <div className="eh-card">
            <div className="eh-card-head">
              <h2>计划进度</h2>
              <span className="ml-auto self-center text-xs text-text-2">
                {planToday ? `${planToday.done} / ${planToday.total}` : "未开始"}
              </span>
            </div>
            <div className="eh-pencil-track" aria-hidden="true">
              <span
                className="eh-pencil-fill"
                style={{
                  width: `${
                    planToday && planToday.total > 0
                      ? Math.round((planToday.done / planToday.total) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="mt-3 text-sm leading-6 text-text-2">
              {planToday
                ? planToday.done >= planToday.total
                  ? "今天的饮食与运动都完成了。"
                  : "今天还有饮食与运动两项可以打卡。"
                : "风险评估后会生成一周的饮食与运动安排。"}
            </p>
            <Button
              variant="text"
              className="mt-1"
              onClick={() => navigate(`/members/${currentMember.id}/plan`)}
            >
              打开健康计划 ›
            </Button>
          </div>
        </div>
      </section>

      <section className="eh-card eh-card--flush">
        <div className="eh-card-head px-4 pt-4">
          <h2>最近的报告</h2>
          <div className="eh-card-actions">
            <Button
              variant="text"
              onClick={() => navigate(`/members/${currentMember.id}/reports`)}
            >
              全部报告 ›
            </Button>
          </div>
        </div>
        {reports.isLoading ? (
          <div className="px-4 pb-4">
            <Skeleton className="h-20 rounded" />
          </div>
        ) : reports.data && reports.data.items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="eh-report-table">
              <thead>
                <tr>
                  <th scope="col">体检日期</th>
                  <th scope="col">机构</th>
                  <th scope="col" className="text-right">指标</th>
                  <th scope="col" className="text-right">异常</th>
                  <th scope="col">状态</th>
                  <th scope="col">风险</th>
                  <th scope="col" className="text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {reports.data.items.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <span className="data-font text-text">{report.examDate}</span>
                    </td>
                    <td className="max-w-[200px] truncate">{report.institution ?? "—"}</td>
                    <td className="text-right data-font">{report.metricCount}</td>
                    <td className="text-right">
                      <span
                        className={`data-font ${report.abnormalCount > 0 ? "count-anomaly" : "count-anomaly is-zero"}`}
                      >
                        {report.abnormalCount}
                      </span>
                    </td>
                    <td>
                      <Tag>{report.status === "CONFIRMED" ? "已确认" : "草稿"}</Tag>
                    </td>
                    <td>
                      {report.overallLevel ? (
                        <RiskBadge level={report.overallLevel} />
                      ) : (
                        <Tag>未评估</Tag>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="link"
                        onClick={() => navigate(`/reports/${report.id}`)}
                      >
                        查看
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {reports.data && reports.data.items.length > 0 ? (
          <div className="eh-report-cards">
            {reports.data.items.map((report) => (
              <article key={report.id} className="eh-report-card">
                <div className="top">
                  <span className="date">{report.examDate}</span>
                  {report.overallLevel ? (
                    <RiskBadge level={report.overallLevel} />
                  ) : (
                    <Tag>未评估</Tag>
                  )}
                  <Tag>{report.status === "CONFIRMED" ? "已确认" : "草稿"}</Tag>
                </div>
                <p className="meta">{report.institution ?? "未填写机构"}</p>
                <div className="foot">
                  <span className="meta">
                    {report.metricCount} 项 · 异常{" "}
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
                </div>
              </article>
            ))}
          </div>
        ) : null}
        {reports.data && reports.data.items.length === 0 ? (
          <div className="px-4 pb-5">
            <p className="text-sm text-text-2">
              还没有报告。先录入一份，风险与趋势会跟着出现。
            </p>
            <Button
              variant="primary"
              className="mt-3"
              onClick={() => navigate(`/members/${currentMember.id}/reports/new`)}
            >
              录入报告
            </Button>
          </div>
        ) : null}
      </section>

      <p className="eh-disclaimer">
        医学阈值与参考区间为示例，需按实验室报告配置并由医学背景人员复核。
        <Link to="/knowledge" className="ml-1 text-text-2 underline underline-offset-2">
          阅读科普
        </Link>
      </p>
    </>
  );
}
