import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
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
import { ApiError, adminApi } from "../lib/api";
import type { AdminAdvice } from "../lib/types";
import { riskLabels } from "../lib/utils";

interface AdviceForm {
  indicatorId: string;
  level: string;
  title: string;
  bodyMd: string;
  sourceRef: string;
  enabled: boolean;
}

const EMPTY: AdviceForm = {
  indicatorId: "",
  level: "",
  title: "",
  bodyMd: "",
  sourceRef: "",
  enabled: true,
};

export function AdminAdvicePage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminAdvice | null>(null);
  const [form, setForm] = useState<AdviceForm>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AdminAdvice | null>(null);

  const advice = useQuery({
    queryKey: ["admin", "advice"],
    queryFn: () => adminApi.advice(),
  });
  const indicators = useQuery({
    queryKey: ["admin", "indicators", ""],
    queryFn: () => adminApi.indicators({}),
  });
  const indicatorNames = new Map(
    (indicators.data?.items ?? []).map((item) => [item.id, item.name]),
  );

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setError(null);
    setDialogOpen(true);
  };
  const openEdit = (item: AdminAdvice) => {
    setEditing(item);
    setForm({
      indicatorId: item.indicatorId ?? "",
      level: item.level ?? "",
      title: item.title,
      bodyMd: item.bodyMd,
      sourceRef: item.sourceRef ?? "",
      enabled: item.enabled,
    });
    setError(null);
    setDialogOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    const payload = {
      indicatorId: form.indicatorId || null,
      level: form.level || null,
      title: form.title.trim(),
      bodyMd: form.bodyMd,
      sourceRef: form.sourceRef || null,
      enabled: form.enabled,
    };
    try {
      if (editing) await adminApi.updateAdvice(editing.id, payload);
      else await adminApi.createAdvice(payload);
      await queryClient.invalidateQueries({ queryKey: ["admin", "advice"] });
      setDialogOpen(false);
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "保存失败，请稍后重试。",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="建议文案"
        description="按指标与风险级别维护标题、正文和来源。正文中的 HTML 会被清洗。"
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Icon name="plus" size={16} />
            新建文案
          </Button>
        }
      />

      {advice.isLoading ? (
        <Skeleton className="h-64 rounded-card" />
      ) : advice.isError ? (
        <ErrorState
          message="建议文案加载失败。"
          action={<Button onClick={() => void advice.refetch()}>重试</Button>}
        />
      ) : (advice.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          title="还没有建议文案"
          description="新建一条按指标或级别维护的文案；规则会引用已启用的内容。"
          action={<Button onClick={openCreate}>新建文案</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="table-base min-w-[760px]">
            <thead>
              <tr>
                <th scope="col">标题</th>
                <th scope="col">指标</th>
                <th scope="col">级别</th>
                <th scope="col">启用</th>
                <th scope="col" className="text-right">
                  操作
                </th>
              </tr>
            </thead>
            <tbody>
              {advice.data?.items.map((item) => (
                <tr key={item.id}>
                  <td className="text-text">{item.title}</td>
                  <td className="text-text-2">
                    {item.indicatorId
                      ? indicatorNames.get(item.indicatorId) ?? item.indicatorId
                      : "通用"}
                  </td>
                  <td className="text-text-2">
                    {item.level ? riskLabels[item.level] ?? item.level : "通用"}
                  </td>
                  <td>
                    <Tag>{item.enabled ? "启用" : "停用"}</Tag>
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button variant="text" onClick={() => openEdit(item)}>
                        编辑
                      </Button>
                      <Button variant="text" onClick={() => setDeleting(item)}>
                        删除
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? "编辑建议文案" : "新建建议文案"}
        width="620px"
        footer={
          <>
            <Button onClick={() => setDialogOpen(false)} disabled={saving}>
              取消
            </Button>
            <Button variant="primary" onClick={save} loading={saving}>
              保存
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error ? <InlineError message={error} /> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="关联指标（可选）" htmlFor="advice-indicator">
              <Select
                id="advice-indicator"
                value={form.indicatorId}
                onChange={(event) => setForm({ ...form, indicatorId: event.target.value })}
              >
                <option value="">通用</option>
                {indicators.data?.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="风险级别（可选）" htmlFor="advice-level">
              <Select
                id="advice-level"
                value={form.level}
                onChange={(event) => setForm({ ...form, level: event.target.value })}
              >
                <option value="">通用</option>
                <option value="ATTENTION">关注</option>
                <option value="REVISIT">复查</option>
                <option value="SEE_DOCTOR">就医</option>
              </Select>
            </Field>
          </div>
          <Field label="标题" htmlFor="advice-title">
            <Input
              id="advice-title"
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </Field>
          <Field label="正文（Markdown）" htmlFor="advice-body">
            <Textarea
              id="advice-body"
              className="min-h-40"
              value={form.bodyMd}
              onChange={(event) => setForm({ ...form, bodyMd: event.target.value })}
            />
          </Field>
          <Field label="来源" htmlFor="advice-source">
            <Input
              id="advice-source"
              value={form.sourceRef}
              onChange={(event) => setForm({ ...form, sourceRef: event.target.value })}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-text-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-accent"
              checked={form.enabled}
              onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
            />
            启用
          </label>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await adminApi.deleteAdvice(deleting.id);
            await queryClient.invalidateQueries({ queryKey: ["admin", "advice"] });
            setDeleting(null);
          } catch (apiError) {
            setError(
              apiError instanceof ApiError ? apiError.problem.detail : "删除失败。",
            );
            setDeleting(null);
          }
        }}
        title={`删除「${deleting?.title ?? ""}」？`}
        description="删除后前台规则将不再引用这条文案；历史评估仍保留当时的快照。"
        confirmText="删除文案"
      />
    </>
  );
}
