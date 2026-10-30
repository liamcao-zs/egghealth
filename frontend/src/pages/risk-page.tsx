import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { RiskBadge } from "../components/domain/common";
import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Tag,
} from "../components/ui";
import { useMember } from "../app/member-context";
import { ApiError, assessmentApi } from "../lib/api";
import type { Assessment, AssessmentTrace, Finding } from "../lib/types";
import { riskLabels } from "../lib/utils";

const GROUPS = [
  { key: "SEE_DOCTOR", title: "就医" },
  { key: "REVISIT", title: "复查" },
  { key: "ATTENTION", title: "关注" },
  { key: "UNKNOWN", title: "待确认" },
];

const borderTone: Record<string, string> = {
  SEE_DOCTOR: "border-l-risk-doctor",
  REVISIT: "border-l-risk-revisit",
  ATTENTION: "border-l-risk-attention",
  UNKNOWN: "border-l-line-strong",
};

export function RiskPage() {
  const { memberId } = useParams();
  const { members, loading } = useMember();
  const member = members.find((item) => item.id === memberId) ?? null;
  const navigate = useNavigate();
  const [traceOpen, setTraceOpen] = useState(false);

  const assessment = useQuery({
    queryKey: ["latestAssessment", memberId],
    queryFn: () => assessmentApi.latest(memberId!),
    enabled: Boolean(memberId && member),
    retry: false,
  });
  const trace = useQuery({
    queryKey: ["assessmentTrace", assessment.data?.id],
    queryFn: () => assessmentApi.trace(assessment.data!.id),
    enabled: traceOpen && Boolean(assessment.data?.id),
  });

  if (!loading && !member) {
    return (
      <>
        <PageHeader title="风险分级" />
        <EmptyState
          title="找不到这个成员"
          description="请从家庭档案重新选择成员。"
          action={<Button onClick={() => navigate("/members")}>返回家庭档案</Button>}
        />
      </>
    );
  }

  const notFound =
    assessment.isError &&
    assessment.error instanceof ApiError &&
    assessment.error.status === 404;

  return (
    <>
      <PageHeader
        title="风险分级"
        description={
          member
            ? `${member.name} · 规则引擎根据已确认报告给出关注/复查/就医提示。`
            : "规则引擎的风险提示。"
        }
        actions={
          member ? (
            <Button onClick={() => navigate(`/members/${member.id}/reports`)}>
              查看报告
            </Button>
          ) : null
        }
      />

      {assessment.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-40 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      ) : notFound ? (
        <EmptyState
          title="还没有风险评估"
          description="先录入或上传一份体检报告，确认归档后会自动生成评估。"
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
      ) : assessment.isError || !assessment.data ? (
        <ErrorState
          message="风险评估加载失败，请稍后重试。"
          action={<Button onClick={() => void assessment.refetch()}>重试</Button>}
        />
      ) : (
        <>
          <AssessmentSummary
            assessment={assessment.data}
            onTrace={() => setTraceOpen(true)}
            onReport={() => navigate(`/reports/${assessment.data!.reportId}`)}
          />
          <FindingGroups
            findings={assessment.data.findings}
            reportId={assessment.data.reportId}
            onReport={() => navigate(`/reports/${assessment.data!.reportId}`)}
          />
          <p className="mt-6 text-xs leading-5 text-text-3">
            {assessment.data.disclaimer}
          </p>
        </>
      )}

      <Drawer
        open={traceOpen}
        onClose={() => setTraceOpen(false)}
        title="判定依据"
      >
        {trace.isLoading ? (
          <Skeleton className="h-64 rounded" />
        ) : trace.isError || !trace.data ? (
          <ErrorState
            message="判定依据加载失败。"
            action={<Button onClick={() => void trace.refetch()}>重试</Button>}
          />
        ) : (
          <TraceContent trace={trace.data} />
        )}
      </Drawer>
    </>
  );
}

function AssessmentSummary({
  assessment,
  onTrace,
  onReport,
}: {
  assessment: Assessment;
  onTrace: () => void;
  onReport: () => void;
}) {
  const summary = assessment.summary;
  return (
    <section className="rounded-card border border-line p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <RiskBadge level={assessment.overallLevel} />
            {assessment.critical ? <Tag>危急值</Tag> : null}
            {assessment.needsReview ? <Tag>建议人工复核</Tag> : null}
          </div>
          <p className="mt-2 text-lg font-medium text-text">
            {assessment.overallLevel === "NORMAL"
              ? "本次可评估项未见需就医提示"
              : `总体提示：${riskLabels[assessment.overallLevel] ?? assessment.overallLevel}`}
          </p>
          <p className="mt-1 text-sm text-text-2">
            本次 {summary.totalFindings} 项提示：{summary.seeDoctor} 项就医、{" "}
            {summary.revisit} 项复查、{summary.attention} 项关注
            {summary.unknown > 0 ? `、${summary.unknown} 项待确认` : ""}。
          </p>
          <p className="mt-2 text-xs text-text-3">
            规则集 {assessment.ruleSetVersion} ｜ 置信度{" "}
            {Math.round(assessment.confidence * 100)}% ｜ 数据完整性{" "}
            {Math.round(assessment.dataCompleteness * 100)}%
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onTrace}>查看判定依据</Button>
          <Button onClick={onReport}>查看原始报告</Button>
        </div>
      </div>
      {assessment.critical ? (
        <div className="mt-4 rounded border border-risk-doctor bg-risk-doctor-bg px-4 py-3 text-sm text-risk-doctor">
          本次命中危急值规则，请尽快就医或前往急诊；不要因识别置信度较低而延迟就医。
        </div>
      ) : null}
      {assessment.needsReview ? (
        <div className="mt-4 rounded border border-line bg-bg-subtle px-4 py-3 text-sm text-text-2">
          本次数据完整性或识别质量不足，结论已标记为待复核。数据质量提示不会把“就医”降为“关注”，也不会把“无法判断”说成“正常”。
        </div>
      ) : null}
    </section>
  );
}

function FindingGroups({
  findings,
  reportId,
  onReport,
}: {
  findings: Finding[];
  reportId: string;
  onReport: () => void;
}) {
  if (findings.length === 0) {
    return (
      <div className="mt-5 rounded-card border border-line px-5 py-8 text-center">
        <p className="text-base font-medium text-text">未触发规则</p>
        <p className="mt-1 text-sm text-text-2">
          本次可评估项未见提示。仍建议按体检机构建议定期复查。
        </p>
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-6">
      {GROUPS.map((group) => {
        const items = findings.filter((item) => item.level === group.key);
        if (items.length === 0) return null;
        return (
          <section key={group.key} aria-labelledby={`risk-${group.key}`}>
            <h2
              id={`risk-${group.key}`}
              className="mb-2 text-sm font-medium text-text-2"
            >
              {group.title} · {items.length} 项
            </h2>
            <div className="divide-y divide-line rounded-card border border-line">
              {items.map((finding) => (
                <FindingRow
                  key={finding.id}
                  finding={finding}
                  reportId={reportId}
                  onReport={onReport}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function FindingRow({
  finding,
  reportId,
  onReport,
}: {
  finding: Finding;
  reportId: string;
  onReport: () => void;
}) {
  return (
    <article className={`border-l-2 px-4 py-4 ${borderTone[finding.level] ?? "border-l-line"}`}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-base font-medium text-text">
          {finding.indicatorName ?? "本次报告"}
        </span>
        {finding.value !== null ? (
          <span className="text-sm text-text-2">
            {finding.value} {finding.unit ?? ""}
          </span>
        ) : null}
        <RiskBadge level={finding.level} />
        {finding.critical ? <Tag>危急</Tag> : null}
      </div>
      <p className="mt-2 text-sm leading-6 text-text-2">{finding.explanation}</p>
      <p className="mt-1 text-sm leading-6 text-text">建议：{finding.action}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-3">
        <span>规则 {finding.ruleCode}</span>
        {finding.source ? <span>来源：{finding.source}</span> : null}
        <button
          type="button"
          onClick={onReport}
          className="text-text-2 underline underline-offset-2 hover:text-text"
        >
          查看原始报告
        </button>
        <span className="sr-only">报告 {reportId}</span>
      </div>
    </article>
  );
}

function TraceContent({ trace }: { trace: AssessmentTrace }) {
  return (
    <div className="space-y-6 text-sm">
      <section>
        <h3 className="mb-2 text-sm font-medium text-text">置信度构成</h3>
        <dl className="space-y-1.5">
          {Object.entries(trace.confidenceComponents).map(([key, value]) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <dt className="text-text-2">{componentLabel(key)}</dt>
              <dd className="text-text-2">{Math.round(value * 100)}%</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-text">命中的规则</h3>
        {trace.matched.length === 0 ? (
          <p className="text-text-2">没有规则命中。</p>
        ) : (
          <ul className="space-y-2">
            {trace.matched.map((item, index) => (
              <li key={index} className="rounded border border-line px-3 py-2">
                <p className="text-text">{String(item.ruleName ?? item.ruleCode ?? "")}</p>
                <p className="mt-0.5 text-xs text-text-3">
                  {String(item.ruleCode ?? "")} ·{" "}
                  {String(item.indicatorCode ?? "报告级")} ·{" "}
                  {String(item.severity ?? "")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-text">未命中 Top 5</h3>
        {trace.notMatchedTop.length === 0 ? (
          <p className="text-text-2">无。</p>
        ) : (
          <ul className="space-y-2">
            {trace.notMatchedTop.map((item, index) => (
              <li key={index} className="text-xs leading-5 text-text-2">
                <span className="text-text">{String(item.ruleCode ?? "")}</span>：
                {String(item.failedCondition ?? "")}
              </li>
            ))}
          </ul>
        )}
      </section>

      {trace.dataQualityFindings.length > 0 ? (
        <section>
          <h3 className="mb-2 text-sm font-medium text-text">待复核项</h3>
          <ul className="space-y-2">
            {trace.dataQualityFindings.map((item, index) => (
              <li key={index} className="text-xs leading-5 text-text-2">
                {String(item.indicatorName ?? item.indicatorCode ?? "")}：
                {Array.isArray(item.reasons) ? item.reasons.join("；") : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h3 className="mb-2 text-sm font-medium text-text">冲突消解</h3>
        <p className="text-sm leading-6 text-text-2">
          {trace.conflictResolution || "未发生规则冲突。"}
        </p>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-text">数据质量</h3>
        <dl className="grid grid-cols-2 gap-2 text-xs text-text-2">
          <div>低置信度：{Number(trace.dataQuality.lowConfidence ?? 0)}</div>
          <div>缺单位：{Number(trace.dataQuality.unitMissing ?? 0)}</div>
          <div>缺区间：{Number(trace.dataQuality.rangeMissing ?? 0)}</div>
          <div>重复冲突：{Number(trace.dataQuality.duplicateConflicts ?? 0)}</div>
        </dl>
      </section>

      <details className="rounded border border-line px-3 py-2">
        <summary className="cursor-pointer text-sm text-text-2">技术详情</summary>
        <dl className="mt-2 space-y-1 text-xs text-text-3">
          <div>规则集：{trace.ruleSetVersion}</div>
          <div>引擎：{trace.engineVersion}</div>
          <div>输入哈希：{trace.inputHash}</div>
          <div>耗时：{trace.latencyMs} ms</div>
          <div>评估次数：{trace.evaluatedRules}</div>
        </dl>
      </details>

      <p className="text-xs leading-5 text-text-3">
        本系统用于健康信息整理与风险提示，不构成诊断或治疗建议。
      </p>
    </div>
  );
}

function componentLabel(key: string): string {
  return (
    {
      completeness: "数据完整性",
      ocrQuality: "OCR / 录入质量",
      ruleCoverage: "规则覆盖",
      rangeSpecificity: "参考区间特异性",
      historyAvailability: "历史可用性",
    }[key] ?? key
  );
}
