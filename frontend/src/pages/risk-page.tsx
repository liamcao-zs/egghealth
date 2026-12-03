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

const GROUPS = [
  { key: "SEE_DOCTOR", title: "建议就医", cls: "is-doctor" },
  { key: "REVISIT", title: "建议复查", cls: "is-revisit" },
  { key: "ATTENTION", title: "持续关注", cls: "" },
  { key: "UNKNOWN", title: "待确认", cls: "" },
];

function stripAdvice(text: string): string {
  return text.replace(/^建议[：:]\s*/, "");
}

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
        title="风险提示"
        description={
          member ? `${member.name} · 最近一次已确认报告的规则判定` : undefined
        }
        actions={
          member ? (
            <>
              <Button onClick={() => setTraceOpen(true)}>判定依据</Button>
              <Button onClick={() => navigate(`/members/${member.id}/reports`)}>
                查看报告
              </Button>
            </>
          ) : null
        }
      />

      {assessment.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-card" />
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
          <AssessmentSummary assessment={assessment.data} />
          <FindingGroups
            findings={assessment.data.findings}
            onTrace={() => setTraceOpen(true)}
          />
          <p className="eh-disclaimer">{assessment.data.disclaimer}</p>
        </>
      )}

      <Drawer
        open={traceOpen}
        onClose={() => setTraceOpen(false)}
        title="判定依据"
      >
        {!assessment.data ? (
          <p className="text-sm text-text-2">还没有可查看的评估。</p>
        ) : trace.isLoading ? (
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

function AssessmentSummary({ assessment }: { assessment: Assessment }) {
  const summary = assessment.summary;
  return (
    <section className="eh-stack-md">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="eh-verdict">
          <span className="item is-doctor">
            <strong>{summary.seeDoctor}</strong>
            <span>建议就医</span>
          </span>
          <span className="sep" aria-hidden="true">·</span>
          <span className="item">
            <strong>{summary.revisit}</strong>
            <span>建议复查</span>
          </span>
          <span className="sep" aria-hidden="true">·</span>
          <span className="item">
            <strong>{summary.attention}</strong>
            <span>持续关注</span>
          </span>
          <span className="sep" aria-hidden="true">·</span>
          <span className="item">
            <strong>{summary.unknown}</strong>
            <span>待确认</span>
          </span>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Tag>置信度 {Math.round(assessment.confidence * 100)}%</Tag>
          {assessment.needsReview ? <Tag>待复核</Tag> : null}
        </div>
      </div>

      {assessment.critical ? (
        <p className="eh-risk-note is-critical">
          本次命中危急值规则，请尽快就医或前往急诊。识别置信度较低时不降低级别。
        </p>
      ) : null}
      {assessment.needsReview ? (
        <p className="eh-risk-note">
          数据完整性或识别质量不足，结论已标记为待复核；不会把「就医」降为「关注」。
        </p>
      ) : null}
    </section>
  );
}

function FindingGroups({
  findings,
  onTrace,
}: {
  findings: Finding[];
  onTrace: () => void;
}) {
  if (findings.length === 0) {
    return (
      <div className="eh-card">
        <div className="eh-empty">
          <p className="t">这次没有需要提示的指标</p>
          <p className="s">本次可评估项未见提示。仍建议按体检机构建议定期复查。</p>
        </div>
      </div>
    );
  }
  return (
    <div className="eh-risk-sheet">
      {GROUPS.map((group) => {
        const items = findings.filter((item) => item.level === group.key);
        if (items.length === 0) return null;
        return (
          <section
            key={group.key}
            className={`eh-risk-group ${group.cls}`}
            aria-label={group.title}
          >
            <div className="eh-risk-group-head">
              <RiskBadge level={group.key} />
              <span className="rule-line" aria-hidden="true" />
              <span className="count">{items.length} 项</span>
            </div>
            <div className="eh-risk-group-body">
              {items.map((finding) => (
                <FindingRow key={finding.id} finding={finding} onTrace={onTrace} />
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
  onTrace,
}: {
  finding: Finding;
  onTrace: () => void;
}) {
  const tone =
    {
      SEE_DOCTOR: "var(--risk-doctor)",
      REVISIT: "var(--risk-revisit)",
      ATTENTION: "var(--risk-attention)",
      UNKNOWN: "var(--line-strong)",
    }[finding.level] ?? "var(--line-strong)";
  return (
    <article className="eh-risk-item" style={{ borderLeftColor: tone }}>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-hand text-[17px] leading-tight text-text">
          {finding.indicatorName ?? "本次报告"}
        </span>
        <RiskBadge level={finding.level} />
        {finding.critical ? <Tag>危急</Tag> : null}
      </div>
      <p className="risk-reading">
        {finding.value !== null ? (
          <>
            <strong>
              {finding.value} {finding.unit ?? ""}
            </strong>
            {" · "}
          </>
        ) : null}
        {finding.explanation}
      </p>
      <p className="risk-action">{stripAdvice(finding.action)}</p>
      <button type="button" className="link basis-link" onClick={onTrace}>
        查看判定依据 ›
      </button>
    </article>
  );
}

function TraceContent({ trace }: { trace: AssessmentTrace }) {
  return (
    <div className="space-y-6 text-sm">
      <section>
        <h3 className="mb-2 text-sm text-text">置信度构成</h3>
        <dl className="space-y-1.5">
          {Object.entries(trace.confidenceComponents).map(([key, value]) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <dt className="text-text-2">{componentLabel(key)}</dt>
              <dd className="data-font text-text-2">
                {Math.round(value * 100)}%
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h3 className="mb-2 text-sm text-text">命中的规则</h3>
        {trace.matched.length === 0 ? (
          <p className="text-text-2">没有规则命中。</p>
        ) : (
          <ul className="space-y-2">
            {trace.matched.map((item, index) => (
              <li key={index} className="rounded border border-line bg-paper px-3 py-2">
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
        <h3 className="mb-2 text-sm text-text">未命中 Top 5</h3>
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
          <h3 className="mb-2 text-sm text-text">待复核项</h3>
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
        <h3 className="mb-2 text-sm text-text">冲突消解</h3>
        <p className="text-sm leading-6 text-text-2">
          {trace.conflictResolution || "未发生规则冲突。"}
        </p>
      </section>

      <section>
        <h3 className="mb-2 text-sm text-text">数据质量</h3>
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
