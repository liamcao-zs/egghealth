import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/ui/icon";
import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Tag,
} from "../components/ui";
import { useMember } from "../app/member-context";
import { ApiError, assessmentApi, planApi } from "../lib/api";
import type { Plan, PlanDay } from "../lib/types";

function currentMonday(): string {
  const now = new Date();
  const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  const day = date.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}

function localDate(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

type Meal = { label: string; text: string };

function parseDiet(diet: string): { meals: Meal[]; thoughts: string[] } {
  const meals: Meal[] = [];
  const thoughts: string[] = [];
  const mealRe =
    /(早餐|午餐|晚餐)[：:]\s*([^。]+?)(?=(?:早餐|午餐|晚餐)[：:]|。|$)/g;
  let match: RegExpExecArray | null;
  while ((match = mealRe.exec(diet)) !== null) {
    meals.push({ label: match[1], text: match[2].replace(/[；;]$/, "").trim() });
  }
  const thoughtRe = /(低盐思路|控糖思路|控脂思路)[：:]([^。]+)/g;
  while ((match = thoughtRe.exec(diet)) !== null) {
    thoughts.push(`${match[1]}：${match[2].trim()}`);
  }
  if (meals.length === 0) {
    return { meals: [{ label: "饮食", text: diet }], thoughts };
  }
  return { meals, thoughts };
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
        description={member ? `${member.name} · 本周饮食与运动` : "本周饮食与运动"}
        actions={
          plan.data ? (
            <Button onClick={() => void generate(true)} loading={working}>
              重新生成
            </Button>
          ) : null
        }
      />

      {error ? (
        <p className="eh-risk-note is-critical" role="alert">
          错误：{error}
        </p>
      ) : null}

      {assessment.isLoading || plan.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-card" />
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
          description="依据最新评估生成 7 天饮食与运动安排；生成后可逐项打卡。"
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
        <PlanContent plan={plan.data} onToggle={toggle} />
      )}
    </>
  );
}

function PlanContent({
  plan,
  onToggle,
}: {
  plan: Plan;
  onToggle: (itemId: string | null, done: boolean) => void;
}) {
  const total = plan.days.length * 2;
  const done = plan.days.reduce(
    (sum, day) => sum + Number(day.doneDiet) + Number(day.doneExercise),
    0,
  );
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const today = localDate();

  return (
    <>
      <div className="eh-progress-card">
        <div className="eh-progress-copy">
          <p className="t">
            已完成 <span className="data-font">{done}</span> /{" "}
            <span className="data-font">{total}</span> 项
          </p>
          <p className="s">
            {plan.sourceNote}
            {percent === 100 ? " · 本周全部完成" : ""}
          </p>
        </div>
        <div
          className="eh-pencil-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-label="本周计划完成进度"
        >
          <span className="eh-pencil-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="eh-week-grid">
        {plan.days.map((day) => (
          <DayCard key={day.dayOfWeek} day={day} today={today} onToggle={onToggle} />
        ))}
      </div>

      <div className="eh-card">
        <div className="eh-card-head">
          <h2>注意事项</h2>
        </div>
        <p className="text-sm leading-7 text-text-2">{plan.precautions}</p>
        <p className="eh-disclaimer mt-2">{plan.disclaimer}</p>
      </div>
    </>
  );
}

function DayCard({
  day,
  today,
  onToggle,
}: {
  day: PlanDay;
  today: string;
  onToggle: (itemId: string | null, done: boolean) => void;
}) {
  const { meals, thoughts } = parseDiet(day.diet);
  const isToday = day.date === today;
  const finished = day.doneDiet && day.doneExercise;
  const dow = ["一", "二", "三", "四", "五", "六", "日"][day.dayOfWeek - 1];
  return (
    <article className={`eh-day ${isToday ? "is-today" : ""} ${finished ? "is-done" : ""}`}>
      <div className="eh-day-head">
        <span className="dow">周{dow}</span>
        <span className="date">{day.date}</span>
        {isToday ? (
          <span className="today-tag">
            <Tag tone="accent">今天</Tag>
          </span>
        ) : null}
      </div>

      <div className="eh-meal">
        {meals.map((meal) => (
          <p key={meal.label}>
            <b>{meal.label}</b> · {meal.text}
          </p>
        ))}
      </div>

      {thoughts.length > 0 ? (
        <details>
          <summary>为什么这样吃</summary>
          <div className="grid gap-1 pb-1">
            {thoughts.map((thought) => (
              <p key={thought}>{thought}</p>
            ))}
          </div>
        </details>
      ) : null}

      <p className="text-sm leading-6 text-text-2">
        <span className="text-text">运动</span> · {day.exercise}
      </p>

      <div className="eh-checks">
        <label className="eh-check">
          <input
            type="checkbox"
            checked={day.doneDiet}
            aria-label={`${day.date} 饮食完成`}
            onChange={(event) => onToggle(day.dietItemId, event.target.checked)}
          />
          <span className="box" aria-hidden="true">
            {day.doneDiet ? <Icon name="check" size={13} /> : null}
          </span>
          <span className="label">饮食</span>
        </label>
        <label className="eh-check">
          <input
            type="checkbox"
            checked={day.doneExercise}
            aria-label={`${day.date} 运动完成`}
            onChange={(event) => onToggle(day.exerciseItemId, event.target.checked)}
          />
          <span className="box" aria-hidden="true">
            {day.doneExercise ? <Icon name="check" size={13} /> : null}
          </span>
          <span className="label">运动</span>
        </label>
      </div>
    </article>
  );
}
