import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from "../components/ui";
import { useMember } from "../app/member-context";
import { ApiError, assessmentApi, planApi } from "../lib/api";
import type { Plan } from "../lib/types";

function currentMonday(): string {
  const now = new Date();
  const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  const day = date.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}

export function PlanPage() {
  const { memberId } = useParams();
  const { members, loading } = useMember();
  const member = members.find((item) => item.id === memberId) ?? null;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const weekStart = currentMonday();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const assessment = useQuery({
    queryKey: ["latestAssessment", memberId],
    queryFn: () => assessmentApi.latest(memberId!),
    enabled: Boolean(memberId && member),
    retry: false,
  });
  const plan = useQuery({
    queryKey: ["plan", memberId, weekStart],
    queryFn: () => planApi.get(memberId!, weekStart),
    enabled: Boolean(memberId && member),
    retry: false,
  });

  if (!loading && !member) {
    return (
      <>
        <PageHeader title="健康计划" />
        <EmptyState
          title="找不到这个成员"
          description="请从家庭档案重新选择成员。"
          action={<Button onClick={() => navigate("/members")}>返回家庭档案</Button>}
        />
      </>
    );
  }

  const assessmentMissing =
    assessment.isError &&
    assessment.error instanceof ApiError &&
    assessment.error.status === 404;
  const planMissing =
    plan.isError && plan.error instanceof ApiError && plan.error.status === 404;

  const generate = async (force = false) => {
    if (!member || !assessment.data) return;
    setWorking(true);
    setError(null);
    try {
      const result = await planApi.generate(
        member.id,
        assessment.data.id,
        weekStart,
        force,
      );
      queryClient.setQueryData(["plan", member.id, weekStart], result);
      await queryClient.invalidateQueries({ queryKey: ["memberSummary", member.id] });
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "计划生成失败，请稍后重试。",
      );
    } finally {
      setWorking(false);
    }
  };

  const toggle = async (itemId: string | null, done: boolean) => {
    if (!itemId || !member) return;
    setError(null);
    try {
      await planApi.toggleItem(itemId, done);
      await queryClient.invalidateQueries({ queryKey: ["plan", member.id, weekStart] });
      await queryClient.invalidateQueries({ queryKey: ["memberSummary", member.id] });
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "更新完成状态失败。",
      );
    }
  };

  return (
    <>
      <PageHeader
        title="健康计划"
        description={
          member
            ? `${member.name} · 依据最近一次风险评估生成 7 天饮食与运动计划。`
            : "7 天饮食与运动计划。"
        }
        actions={
          plan.data ? (
            <Button onClick={() => void generate(true)} loading={working}>
              重新生成
            </Button>
          ) : null
        }
      />

      {error ? (
        <div className="mb-3 rounded border border-line-strong px-3 py-2 text-sm text-text-2">
          错误：{error}
        </div>
      ) : null}

      {assessment.isLoading || plan.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      ) : assessmentMissing ? (
        <EmptyState
          title="先生成风险评估"
          description="健康计划依据最新评估生成。先录入并确认一份体检报告。"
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
      ) : assessment.isError ? (
        <ErrorState
          message="评估加载失败，暂时不能生成计划。"
          action={<Button onClick={() => void assessment.refetch()}>重试</Button>}
        />
      ) : planMissing ? (
        <EmptyState
          title="本周还没有计划"
          description="依据最新评估生成 7 天饮食与运动安排；生成后可逐项勾选完成。"
          action={
            <Button variant="primary" onClick={() => void generate(false)} loading={working}>
              生成本周计划
            </Button>
          }
        />
      ) : plan.isError || !plan.data ? (
        <ErrorState
          message="计划加载失败，请稍后重试。"
          action={<Button onClick={() => void plan.refetch()}>重试</Button>}
        />
      ) : (
        <PlanContent
          plan={plan.data}
          onToggle={toggle}
          onRegenerate={() => void generate(true)}
          working={working}
        />
      )}
    </>
  );
}

function PlanContent({
  plan,
  onToggle,
  onRegenerate,
  working,
}: {
  plan: Plan;
  onToggle: (itemId: string | null, done: boolean) => void;
  onRegenerate: () => void;
  working: boolean;
}) {
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-2">{plan.sourceNote}</p>
        <Button variant="text" onClick={onRegenerate} loading={working}>
          重新生成
        </Button>
      </div>

      <div className="overflow-x-auto rounded-card border border-line">
        <table className="table-base min-w-[760px]">
          <thead>
            <tr>
              <th scope="col" className="w-28">
                日期
              </th>
              <th scope="col">饮食建议</th>
              <th scope="col">运动建议</th>
              <th scope="col" className="w-16 text-center">
                饮食
              </th>
              <th scope="col" className="w-16 text-center">
                运动
              </th>
            </tr>
          </thead>
          <tbody>
            {plan.days.map((day) => (
              <tr key={day.dayOfWeek}>
                <td className="align-top text-text-2">
                  <p>周{["一", "二", "三", "四", "五", "六", "日"][day.dayOfWeek - 1]}</p>
                  <p className="text-xs text-text-3">{day.date}</p>
                </td>
                <td className="align-top text-sm leading-6 text-text-2">{day.diet}</td>
                <td className="align-top text-sm leading-6 text-text-2">{day.exercise}</td>
                <td className="text-center align-top">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-accent"
                    checked={day.doneDiet}
                    aria-label={`${day.date} 饮食完成`}
                    onChange={(event) =>
                      onToggle(day.dietItemId, event.target.checked)
                    }
                  />
                </td>
                <td className="text-center align-top">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-accent"
                    checked={day.doneExercise}
                    aria-label={`${day.date} 运动完成`}
                    onChange={(event) =>
                      onToggle(day.exerciseItemId, event.target.checked)
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 space-y-2 text-sm leading-6 text-text-2">
        <p className="text-sm font-medium text-text">注意事项</p>
        <p>{plan.precautions}</p>
        <p className="text-xs text-text-3">{plan.disclaimer}</p>
      </div>
    </>
  );
}
