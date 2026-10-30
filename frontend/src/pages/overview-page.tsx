import { Link, useNavigate } from "react-router-dom";
import { MemberAvatar, RiskBadge } from "../components/domain/common";
import { Button, EmptyState, PageHeader, Tag } from "../components/ui";
import { useMember } from "../app/member-context";
import { ageLabel, relationLabels, sexLabels } from "../lib/utils";

export function OverviewPage() {
  const { currentMember, loading } = useMember();
  const navigate = useNavigate();

  if (loading) {
    return <p className="text-sm text-text-2">正在加载家庭成员…</p>;
  }

  if (!currentMember) {
    return (
      <>
        <PageHeader title="概览" description="体检报告、趋势与风险提示的家庭工作台。" />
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

  return (
    <>
      <PageHeader
        title="概览"
        description="报告、趋势与风险提示按当前成员加载。"
        actions={
          <>
            <Button onClick={() => navigate(`/members/${currentMember.id}/reports/new`)}>
              录入报告
            </Button>
            <Button
              variant="primary"
              onClick={() => navigate(`/members/${currentMember.id}/reports/ocr`)}
            >
              上传报告
            </Button>
          </>
        }
      />

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-card border border-line p-5 lg:col-span-2">
          <div className="flex items-start gap-3">
            <MemberAvatar name={currentMember.name} size={44} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-medium text-text">{currentMember.name}</h2>
                <Tag>{relationLabels[currentMember.relation] ?? currentMember.relation}</Tag>
                {currentMember.latestLevel ? (
                  <RiskBadge level={currentMember.latestLevel} />
                ) : (
                  <Tag>未评估</Tag>
                )}
              </div>
              <p className="mt-1 text-sm text-text-2">
                {sexLabels[currentMember.sex] ?? currentMember.sex} · {ageLabel(currentMember.age)}
                {currentMember.bmi !== null ? ` · BMI ${currentMember.bmi}` : ""}
              </p>
              <p className="mt-3 text-sm text-text-2">
                {currentMember.reportCount > 0
                  ? `已有 ${currentMember.reportCount} 份报告；最近一次体检 ${currentMember.lastExamDate ?? "日期未记录"}。`
                  : "还没有体检报告。上传第一份，或手动录入。"}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() => navigate(`/members/${currentMember.id}/reports`)}
                >
                  查看报告
                </Button>
                <Button onClick={() => navigate(`/members/${currentMember.id}/risk`)}>
                  查看风险
                </Button>
                <Button onClick={() => navigate("/members")}>家庭档案</Button>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-card border border-line p-5">
          <p className="text-sm font-medium text-text">下一步</p>
          <ol className="mt-3 space-y-3 text-sm leading-6 text-text-2">
            <li>1. 录入或上传一份体检报告。</li>
            <li>2. 确认归档后查看风险分级与判定依据。</li>
            <li>3. 到趋势页对照参考区间观察变化。</li>
          </ol>
          <p className="mt-4 text-xs leading-5 text-text-3">
            本系统用于健康信息整理与风险提示，不构成诊断或治疗建议。
          </p>
        </div>
      </section>

      {currentMember.reportCount === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="还没有体检报告"
            description="上传第一份报告，或手动录入指标。OCR 不可用时可先手工录入。"
            action={
              <>
                <Button
                  variant="primary"
                  onClick={() => navigate(`/members/${currentMember.id}/reports/new`)}
                >
                  手动录入
                </Button>
                <Button onClick={() => navigate(`/members/${currentMember.id}/reports/ocr`)}>
                  拍照识别
                </Button>
              </>
            }
          />
        </div>
      ) : null}

      <p className="mt-6 text-xs leading-5 text-text-3">
        医学阈值与参考区间均为示例，需按实验室报告配置并由医学背景人员复核。
        <Link to="/knowledge" className="ml-1 text-text-2 underline underline-offset-2">
          阅读科普
        </Link>
      </p>
    </>
  );
}
