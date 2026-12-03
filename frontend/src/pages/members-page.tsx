import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { MemberAvatar, RiskBadge } from "../components/domain/common";
import { FamilyCompare } from "../components/domain/family-compare";
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Tag,
  Textarea,
} from "../components/ui";
import { Icon } from "../components/ui/icon";
import { useMember } from "../app/member-context";
import { ApiError, memberApi } from "../lib/api";
import type { Member } from "../lib/types";
import { ageLabel, relationLabels, sexLabels } from "../lib/utils";

const optionalMeasure = (min: number, max: number, label: string) =>
  z
    .string()
    .optional()
    .refine(
      (value) => !value || (Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max),
      `${label}需在 ${min}–${max} 之间`,
    );

const schema = z
  .object({
    name: z.string().trim().min(1, "请输入姓名").max(50, "姓名最多 50 个字符"),
    relation: z.enum(["SELF", "FATHER", "MOTHER", "SPOUSE", "CHILD", "OTHER"]),
    sex: z.enum(["MALE", "FEMALE", "OTHER"]),
    birthYear: z
      .string()
      .regex(/^\d{4}$/, "请输入四位出生年份")
      .refine(
        (value) => Number(value) >= 1900 && Number(value) <= new Date().getFullYear(),
        "出生年份不合法",
      ),
    heightCm: optionalMeasure(50, 250, "身高"),
    weightKg: optionalMeasure(10, 300, "体重"),
    pregnancyStatus: z.enum(["", "NONE", "PREGNANT", "BREASTFEEDING", "UNKNOWN"]),
    phone: z.string().max(30, "电话最多 30 个字符").optional(),
    notes: z.string().max(500, "备注最多 500 个字符").optional(),
  })
  .superRefine((values, context) => {
    if (values.sex !== "FEMALE" && values.pregnancyStatus) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pregnancyStatus"],
        message: "仅女性成员可设置妊娠状态",
      });
    }
  });

type MemberForm = z.infer<typeof schema>;

const emptyForm: MemberForm = {
  name: "",
  relation: "SELF",
  sex: "MALE",
  birthYear: "",
  heightCm: "",
  weightKg: "",
  pregnancyStatus: "",
  phone: "",
  notes: "",
};

export function MembersPage() {
  const { members, loading, error, refetch, currentMemberId, setCurrentMemberId } = useMember();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Member | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<Member | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (member: Member) => {
    setEditing(member);
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await memberApi.remove(deleting.id);
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      setDeleting(null);
    } catch (apiError) {
      setDeleteError(
        apiError instanceof ApiError ? apiError.problem.detail : "删除失败，请稍后重试。",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="家庭档案"
        description="一个账号管理不限数量的家庭成员；报告、趋势与风险均按成员隔离。"
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Icon name="plus" size={16} />
            添加成员
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 rounded-card" />
          <Skeleton className="h-14 rounded-card" />
          <Skeleton className="h-14 rounded-card" />
        </div>
      ) : error ? (
        <ErrorState
          message="成员列表加载失败，请检查网络后重试。"
          action={<Button onClick={refetch}>重试</Button>}
        />
      ) : members.length === 0 ? (
        <EmptyState
          title="还没有家庭成员"
          description="先为自己建档，再添加父母或配偶。成员数量不限。"
          action={
            <Button variant="primary" onClick={openCreate}>
              添加第一位成员
            </Button>
          }
        />
      ) : (
        <div className="eh-member-grid">
          {members.map((member) => {
            const isCurrent = member.id === currentMemberId;
            return (
              <article
                key={member.id}
                className={`eh-member-card ${isCurrent ? "is-current" : ""}`}
              >
                <div className="top">
                  <MemberAvatar name={member.name} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h2 className="name">{member.name}</h2>
                      {isCurrent ? <Tag tone="accent">当前</Tag> : null}
                    </div>
                    <p className="rel">
                      {relationLabels[member.relation] ?? member.relation} ·{" "}
                      {sexLabels[member.sex] ?? member.sex} · {ageLabel(member.age)}
                      {member.bmi !== null ? ` · BMI ${member.bmi}` : ""}
                    </p>
                  </div>
                  {member.latestLevel ? (
                    <RiskBadge level={member.latestLevel} />
                  ) : (
                    <Tag>未评估</Tag>
                  )}
                </div>

                <div className="stats">
                  <span>
                    <b>{member.reportCount}</b> 份报告
                  </span>
                  <span>
                    <b>{member.lastExamDate ? member.lastExamDate.slice(2) : "—"}</b>{" "}
                    最近体检
                  </span>
                </div>

                <div className="foot">
                  {isCurrent ? (
                    <Button
                      variant="primary"
                      onClick={() => navigate(`/members/${member.id}/reports`)}
                    >
                      打开报告
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      onClick={() => {
                        setCurrentMemberId(member.id);
                        navigate(`/members/${member.id}/reports`);
                      }}
                    >
                      切换到 {member.name}
                    </Button>
                  )}
                  <Button variant="text" onClick={() => openEdit(member)}>
                    编辑
                  </Button>
                  <Button
                    variant="text"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleting(member);
                    }}
                  >
                    删除
                  </Button>
                </div>
              </article>
            );
          })}

          <button type="button" className="eh-member-add" onClick={openCreate}>
            <Icon name="plus" size={22} />
            <span className="font-hand text-lg">添加成员</span>
            <span className="text-xs">父母、配偶或子女，成员数量不限</span>
          </button>
        </div>
      )}

      <section className="eh-card">
        <div className="eh-card-head">
          <h2>档案与隐私</h2>
        </div>
        <div className="eh-info-list">
          <div className="row">
            <span className="k">本地存储</span>
            <span className="v">报告照片与识别结果加密保存在本机 SQLite。</span>
          </div>
          <div className="row">
            <span className="k">成员隔离</span>
            <span className="v">报告、趋势、风险与计划按成员隔离，切换不影响他人记录。</span>
          </div>
          <div className="row">
            <span className="k">管理员</span>
            <span className="v">默认不能查看成员健康数据，仅维护指标、规则与文案。</span>
          </div>
          <div className="row">
            <span className="k">删除</span>
            <span className="v">成员需二次确认，关联报告与评估一并删除且不可撤销。</span>
          </div>
        </div>
      </section>

      {members.length >= 2 ? <FamilyCompare members={members} /> : null}

      <MemberDialog
        open={dialogOpen}
        editing={editing}
        onClose={() => setDialogOpen(false)}
        onSaved={(saved) => {
          setDialogOpen(false);
          setCurrentMemberId(saved.id);
          void queryClient.invalidateQueries({ queryKey: ["members"] });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={`删除 ${deleting?.name ?? "成员"}？`}
        description="删除后，该成员的报告、评估与计划将不可再访问，相关原文件也会移除。此操作不可撤销。"
        confirmText="删除成员"
        loading={deleteLoading}
      />
      {deleteError ? (
        <div className="mt-3">
          <InlineError message={deleteError} />
        </div>
      ) : null}
    </>
  );
}

function MemberDialog({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: Member | null;
  onClose: () => void;
  onSaved: (member: Member) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<MemberForm>({
    resolver: zodResolver(schema),
    defaultValues: emptyForm,
  });
  const sex = watch("sex");
  const pregnancy = watch("pregnancyStatus");

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editing) {
      reset({
        name: editing.name,
        relation: editing.relation as MemberForm["relation"],
        sex: editing.sex,
        birthYear: String(editing.birthYear),
        heightCm: editing.heightCm === null ? "" : String(editing.heightCm),
        weightKg: editing.weightKg === null ? "" : String(editing.weightKg),
        pregnancyStatus:
          (editing.pregnancyStatus as MemberForm["pregnancyStatus"]) ?? "",
        phone: editing.phone ?? "",
        notes: editing.notes ?? "",
      });
    } else {
      reset(emptyForm);
    }
  }, [open, editing, reset]);

  useEffect(() => {
    if (sex !== "FEMALE" && pregnancy) {
      setValue("pregnancyStatus", "");
    }
  }, [sex, pregnancy, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const payload: Record<string, unknown> = {
      name: values.name.trim(),
      relation: values.relation,
      sex: values.sex,
      birthYear: Number(values.birthYear),
      heightCm: values.heightCm ? Number(values.heightCm) : null,
      weightKg: values.weightKg ? Number(values.weightKg) : null,
      pregnancyStatus: values.sex === "FEMALE" && values.pregnancyStatus ? values.pregnancyStatus : null,
      phone: values.phone || null,
      notes: values.notes || null,
    };
    try {
      const saved = editing
        ? await memberApi.update(editing.id, payload)
        : await memberApi.create(payload);
      onSaved(saved);
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.problem.detail : "保存失败，请稍后重试。",
      );
    }
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? "编辑成员" : "添加成员"}
      width="560px"
      footer={
        <>
          <Button onClick={onClose} disabled={isSubmitting}>
            取消
          </Button>
          <Button type="submit" form="member-form" variant="primary" loading={isSubmitting}>
            保存
          </Button>
        </>
      }
    >
      <form id="member-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError ? <InlineError message={serverError} /> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="姓名" htmlFor="member-name" error={errors.name?.message}>
            <Input id="member-name" autoFocus {...register("name")} />
          </Field>
          <Field label="关系" htmlFor="member-relation">
            <Select id="member-relation" {...register("relation")}>
              {Object.entries(relationLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="性别" htmlFor="member-sex">
            <Select id="member-sex" {...register("sex")}>
              <option value="MALE">男</option>
              <option value="FEMALE">女</option>
              <option value="OTHER">其他</option>
            </Select>
          </Field>
          <Field
            label="出生年份"
            htmlFor="member-birth-year"
            error={errors.birthYear?.message}
            hint="用于参考区间的年龄匹配"
          >
            <Input
              id="member-birth-year"
              inputMode="numeric"
              placeholder="1988"
              {...register("birthYear")}
            />
          </Field>
          <Field label="身高（cm）" htmlFor="member-height" error={errors.heightCm?.message}>
            <Input id="member-height" inputMode="decimal" {...register("heightCm")} />
          </Field>
          <Field label="体重（kg）" htmlFor="member-weight" error={errors.weightKg?.message}>
            <Input id="member-weight" inputMode="decimal" {...register("weightKg")} />
          </Field>
          {sex === "FEMALE" ? (
            <Field
              label="妊娠状态"
              htmlFor="member-pregnancy"
              error={errors.pregnancyStatus?.message}
            >
              <Select id="member-pregnancy" {...register("pregnancyStatus")}>
                <option value="">未设置</option>
                <option value="NONE">无</option>
                <option value="PREGNANT">妊娠中</option>
                <option value="BREASTFEEDING">哺乳期</option>
                <option value="UNKNOWN">不确定</option>
              </Select>
            </Field>
          ) : null}
          <Field label="联系电话（可选）" htmlFor="member-phone" error={errors.phone?.message}>
            <Input id="member-phone" inputMode="tel" {...register("phone")} />
          </Field>
        </div>
        <Field label="备注（可选）" htmlFor="member-notes" error={errors.notes?.message}>
          <Textarea id="member-notes" {...register("notes")} />
        </Field>
        <p className="text-xs leading-5 text-text-3">
          姓名、身高、体重、电话与备注会加密存储。管理员默认不能查看成员健康数据。
        </p>
      </form>
    </Dialog>
  );
}
