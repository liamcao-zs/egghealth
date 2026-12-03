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
import type { AdminRange, Indicator } from "../lib/types";
import { categoryLabels } from "../lib/utils";

const CATEGORY_OPTIONS = ["BLOOD", "LIVER", "RENAL", "LIPID", "GLUCOSE", "URINE", "VITAL", "OTHER"];

interface IndicatorForm {
  code: string;
  name: string;
  aliases: string;
  category: string;
  defaultUnit: string;
  valueType: string;
  precision: string;
  description: string;
  enabled: boolean;
}

const EMPTY_FORM: IndicatorForm = {
  code: "",
  name: "",
  aliases: "",
  category: "OTHER",
  defaultUnit: "",
  valueType: "NUMERIC",
  precision: "2",
  description: "",
  enabled: true,
};

const EMPTY_RANGE = {
  sex: "ANY",
  ageMin: "0",
  ageMax: "120",
  pregnancy: "ANY",
  lower: "",
  upper: "",
  unit: "",
  source: "",
  effectiveFrom: "2000-01-01",
};

export function AdminIndicatorsPage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Indicator | null>(null);
  const [form, setForm] = useState<IndicatorForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rangeIndicator, setRangeIndicator] = useState<Indicator | null>(null);
  const [rangeForm, setRangeForm] = useState({ ...EMPTY_RANGE });
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [deletingRange, setDeletingRange] = useState<AdminRange | null>(null);
  const [deletingIndicator, setDeletingIndicator] = useState<Indicator | null>(null);

  const indicators = useQuery({
    queryKey: ["admin", "indicators", q],
    queryFn: () => adminApi.indicators({ q: q || undefined }),
  });
  const ranges = useQuery({
    queryKey: ["admin", "ranges", rangeIndicator?.id],
    queryFn: () => adminApi.ranges(rangeIndicator!.id),
    enabled: Boolean(rangeIndicator),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (indicator: Indicator) => {
    setEditing(indicator);
    setForm({
      code: indicator.code,
      name: indicator.name,
      aliases: indicator.aliases.join("、"),
      category: indicator.category,
      defaultUnit: indicator.defaultUnit ?? "",
      valueType: indicator.valueType,
      precision: String(indicator.precision),
      description: indicator.description ?? "",
      enabled: indicator.enabled,
    });
    setError(null);
    setDialogOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      aliases: form.aliases
        .split(/[、,，]/)
        .map((item) => item.trim())
        .filter(Boolean),
      category: form.category,
      defaultUnit: form.defaultUnit || null,
      valueType: form.valueType,
      precision: Number(form.precision),
      description: form.description || null,
      enabled: form.enabled,
    };
    try {
      if (editing) {
        await adminApi.updateIndicator(editing.id, payload);
      } else {
        await adminApi.createIndicator({ ...payload, code: form.code.trim().toUpperCase() });
      }
      await queryClient.invalidateQueries({ queryKey: ["admin", "indicators"] });
      setDialogOpen(false);
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "保存失败，请稍后重试。",
      );
    } finally {
      setSaving(false);
    }
  };

  const addRange = async () => {
    if (!rangeIndicator) return;
    setRangeError(null);
    try {
      await adminApi.createRange(rangeIndicator.id, {
        sex: rangeForm.sex,
        ageMin: Number(rangeForm.ageMin),
        ageMax: Number(rangeForm.ageMax),
        pregnancy: rangeForm.pregnancy,
        lower: rangeForm.lower.trim() === "" ? null : Number(rangeForm.lower),
        upper: rangeForm.upper.trim() === "" ? null : Number(rangeForm.upper),
        unit: rangeForm.unit || rangeIndicator.defaultUnit || "",
        source: rangeForm.source || null,
        effectiveFrom: rangeForm.effectiveFrom,
        effectiveTo: null,
      });
      setRangeForm({ ...EMPTY_RANGE, unit: rangeIndicator.defaultUnit ?? "" });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "ranges", rangeIndicator.id],
      });
    } catch (apiError) {
      setRangeError(
        apiError instanceof ApiError ? apiError.problem.detail : "区间保存失败。",
      );
    }
  };

  return (
    <>
      <PageHeader
        title="指标库"
        description="维护指标编码、名称、分类、单位与参考区间。停用后前台不可选，历史报告仍可显示。"
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Icon name="plus" size={16} />
            新建指标
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="搜索编码、名称或别名"
          className="w-64"
          aria-label="搜索指标"
        />
        <span className="text-sm text-text-3">
          共 {indicators.data?.items.length ?? 0} 项
        </span>
      </div>

      {indicators.isLoading ? (
        <Skeleton className="h-64 rounded-card" />
      ) : indicators.isError ? (
        <ErrorState
          message="指标库加载失败。"
          action={<Button onClick={() => void indicators.refetch()}>重试</Button>}
        />
      ) : (indicators.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          title="没有匹配的指标"
          description="换一个关键词，或新建指标。"
          action={<Button onClick={openCreate}>新建指标</Button>}
        />
      ) : (
        <div className="overflow-x-auto eh-card eh-card--flush">
          <table className="eh-report-table min-w-[820px]">
            <thead>
              <tr>
                <th scope="col">编码</th>
                <th scope="col">名称</th>
                <th scope="col">分类</th>
                <th scope="col">单位</th>
                <th scope="col">类型</th>
                <th scope="col">启用</th>
                <th scope="col" className="text-right">
                  操作
                </th>
              </tr>
            </thead>
            <tbody>
              {indicators.data?.items.map((indicator) => (
                <tr key={indicator.id}>
                  <td className="text-xs text-text-3">{indicator.code}</td>
                  <td className="text-text">{indicator.name}</td>
                  <td className="text-text-2">
                    {categoryLabels[indicator.category] ?? indicator.category}
                  </td>
                  <td className="text-text-2">{indicator.defaultUnit || "—"}</td>
                  <td className="text-text-2">{indicator.valueType}</td>
                  <td>
                    <Tag>{indicator.enabled ? "启用" : "停用"}</Tag>
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button variant="text" onClick={() => openEdit(indicator)}>
                        编辑
                      </Button>
                      <Button
                        variant="text"
                        onClick={() => {
                          setRangeForm({
                            ...EMPTY_RANGE,
                            unit: indicator.defaultUnit ?? "",
                          });
                          setRangeError(null);
                          setRangeIndicator(indicator);
                        }}
                      >
                        参考区间
                      </Button>
                      {indicator.enabled ? (
                        <Button
                          variant="text"
                          onClick={() => setDeletingIndicator(indicator)}
                        >
                          停用
                        </Button>
                      ) : null}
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
        title={editing ? "编辑指标" : "新建指标"}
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
            <Field label="编码" htmlFor="ind-code">
              <Input
                id="ind-code"
                value={form.code}
                disabled={Boolean(editing)}
                onChange={(event) => setForm({ ...form, code: event.target.value })}
                placeholder="GLU_FASTING"
              />
            </Field>
            <Field label="名称" htmlFor="ind-name">
              <Input
                id="ind-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </Field>
            <Field label="分类" htmlFor="ind-category">
              <Select
                id="ind-category"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                {CATEGORY_OPTIONS.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabels[category] ?? category}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="默认单位" htmlFor="ind-unit">
              <Input
                id="ind-unit"
                value={form.defaultUnit}
                onChange={(event) => setForm({ ...form, defaultUnit: event.target.value })}
                placeholder="mmol/L"
              />
            </Field>
            <Field label="值类型" htmlFor="ind-type">
              <Select
                id="ind-type"
                value={form.valueType}
                onChange={(event) => setForm({ ...form, valueType: event.target.value })}
              >
                <option value="NUMERIC">数值</option>
                <option value="TEXT">文本</option>
              </Select>
            </Field>
            <Field label="小数位" htmlFor="ind-precision">
              <Input
                id="ind-precision"
                inputMode="numeric"
                value={form.precision}
                onChange={(event) => setForm({ ...form, precision: event.target.value })}
              />
            </Field>
          </div>
          <Field label="别名（用顿号或逗号分隔）" htmlFor="ind-aliases">
            <Input
              id="ind-aliases"
              value={form.aliases}
              onChange={(event) => setForm({ ...form, aliases: event.target.value })}
            />
          </Field>
          <Field label="说明" htmlFor="ind-description">
            <Textarea
              id="ind-description"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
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

      <Dialog
        open={Boolean(rangeIndicator)}
        onClose={() => setRangeIndicator(null)}
        title={`参考区间 · ${rangeIndicator?.name ?? ""}`}
        width="720px"
      >
        <div className="space-y-5">
          {ranges.isLoading ? (
            <Skeleton className="h-20 rounded" />
          ) : ranges.data && ranges.data.items.length > 0 ? (
            <div className="overflow-x-auto rounded border border-line">
              <table className="eh-report-table min-w-[560px]">
                <thead>
                  <tr>
                    <th scope="col">维度</th>
                    <th scope="col">范围</th>
                    <th scope="col">单位</th>
                    <th scope="col">生效</th>
                    <th scope="col" className="text-right">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ranges.data.items.map((item) => (
                    <tr key={item.id}>
                      <td className="text-text-2">
                        {item.sex} / {item.pregnancy} / {item.ageMin}–{item.ageMax} 岁
                      </td>
                      <td className="text-text-2">
                        {item.lower ?? "—"}–{item.upper ?? "—"}
                      </td>
                      <td className="text-text-2">{item.unit}</td>
                      <td className="text-xs text-text-3">
                        {item.effectiveFrom}
                        {item.effectiveTo ? ` → ${item.effectiveTo}` : ""}
                      </td>
                      <td>
                        <Button
                          variant="text"
                          onClick={() => setDeletingRange(item)}
                        >
                          删除
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-text-2">还没有参考区间。</p>
          )}

          <div className="border-t border-line pt-4">
            <p className="mb-3 text-sm font-medium text-text">新增参考区间</p>
            {rangeError ? <InlineError message={rangeError} /> : null}
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <Field label="性别" htmlFor="range-sex">
                <Select
                  id="range-sex"
                  value={rangeForm.sex}
                  onChange={(event) => setRangeForm({ ...rangeForm, sex: event.target.value })}
                >
                  <option value="ANY">全部</option>
                  <option value="MALE">男</option>
                  <option value="FEMALE">女</option>
                </Select>
              </Field>
              <Field label="妊娠" htmlFor="range-pregnancy">
                <Select
                  id="range-pregnancy"
                  value={rangeForm.pregnancy}
                  onChange={(event) =>
                    setRangeForm({ ...rangeForm, pregnancy: event.target.value })
                  }
                >
                  <option value="ANY">不限</option>
                  <option value="YES">妊娠</option>
                  <option value="NO">非妊娠</option>
                </Select>
              </Field>
              <Field label="单位" htmlFor="range-unit">
                <Input
                  id="range-unit"
                  value={rangeForm.unit}
                  onChange={(event) => setRangeForm({ ...rangeForm, unit: event.target.value })}
                />
              </Field>
              <Field label="年龄下限" htmlFor="range-age-min">
                <Input
                  id="range-age-min"
                  inputMode="numeric"
                  value={rangeForm.ageMin}
                  onChange={(event) => setRangeForm({ ...rangeForm, ageMin: event.target.value })}
                />
              </Field>
              <Field label="年龄上限" htmlFor="range-age-max">
                <Input
                  id="range-age-max"
                  inputMode="numeric"
                  value={rangeForm.ageMax}
                  onChange={(event) => setRangeForm({ ...rangeForm, ageMax: event.target.value })}
                />
              </Field>
              <Field label="生效日期" htmlFor="range-from">
                <Input
                  id="range-from"
                  type="date"
                  value={rangeForm.effectiveFrom}
                  onChange={(event) =>
                    setRangeForm({ ...rangeForm, effectiveFrom: event.target.value })
                  }
                />
              </Field>
              <Field label="下限" htmlFor="range-lower">
                <Input
                  id="range-lower"
                  inputMode="decimal"
                  value={rangeForm.lower}
                  onChange={(event) => setRangeForm({ ...rangeForm, lower: event.target.value })}
                />
              </Field>
              <Field label="上限" htmlFor="range-upper">
                <Input
                  id="range-upper"
                  inputMode="decimal"
                  value={rangeForm.upper}
                  onChange={(event) => setRangeForm({ ...rangeForm, upper: event.target.value })}
                />
              </Field>
              <Field label="来源" htmlFor="range-source">
                <Input
                  id="range-source"
                  value={rangeForm.source}
                  onChange={(event) => setRangeForm({ ...rangeForm, source: event.target.value })}
                />
              </Field>
            </div>
            <Button className="mt-3" variant="primary" onClick={() => void addRange()}>
              添加区间
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingRange)}
        onClose={() => setDeletingRange(null)}
        onConfirm={async () => {
          if (!deletingRange) return;
          try {
            await adminApi.deleteRange(deletingRange.id);
            await queryClient.invalidateQueries({
              queryKey: ["admin", "ranges", rangeIndicator?.id],
            });
            setDeletingRange(null);
          } catch (apiError) {
            setRangeError(
              apiError instanceof ApiError ? apiError.problem.detail : "删除失败。",
            );
            setDeletingRange(null);
          }
        }}
        title="删除这条参考区间？"
        description="删除后，新报告将不再匹配这条区间；历史报告保留原值。"
        confirmText="删除区间"
      />

      <ConfirmDialog
        open={Boolean(deletingIndicator)}
        onClose={() => setDeletingIndicator(null)}
        onConfirm={async () => {
          if (!deletingIndicator) return;
          try {
            await adminApi.disableIndicator(deletingIndicator.id);
            await queryClient.invalidateQueries({ queryKey: ["admin", "indicators"] });
            setDeletingIndicator(null);
          } catch (apiError) {
            setError(
              apiError instanceof ApiError ? apiError.problem.detail : "停用失败。",
            );
            setDeletingIndicator(null);
          }
        }}
        title={`停用 ${deletingIndicator?.name ?? "指标"}？`}
        description="停用后前台新建报告不再可选，历史报告仍会显示该指标。"
        confirmText="停用指标"
      />
    </>
  );
}
