import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Button,
  Drawer,
  ErrorState,
  PageHeader,
  Skeleton,
  Tag,
} from "../components/ui";
import { RiskBadge } from "../components/domain/common";
import { adminApi } from "../lib/api";
import type { AdminRule } from "../lib/types";

export function AdminRulesPage() {
  const [selected, setSelected] = useState<AdminRule | null>(null);
  const rules = useQuery({
    queryKey: ["admin", "rules"],
    queryFn: () => adminApi.rules(),
  });

  return (
    <>
      <PageHeader
        title="规则集"
        description="Lite 版规则由种子 JSON 维护，后台只读。评估会记录规则版本、命中事实与判定依据。"
      />

      {rules.isLoading ? (
        <Skeleton className="h-64 rounded-card" />
      ) : rules.isError ? (
        <ErrorState
          message="规则列表加载失败。"
          action={<Button onClick={() => void rules.refetch()}>重试</Button>}
        />
      ) : (
        <>
          <p className="mb-3 text-sm text-text-2">
            版本 {rules.data?.version} · 共 {rules.data?.items.length ?? 0} 条规则
          </p>
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="table-base min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col">编码</th>
                  <th scope="col">名称</th>
                  <th scope="col">级别</th>
                  <th scope="col" className="text-right">
                    优先级
                  </th>
                  <th scope="col">危急值</th>
                  <th scope="col" className="text-right">
                    命中
                  </th>
                  <th scope="col" className="text-right">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody>
                {rules.data?.items.map((rule) => (
                  <tr key={rule.id}>
                    <td className="text-xs text-text-3">{rule.code}</td>
                    <td className="text-text">{rule.name}</td>
                    <td>
                      <RiskBadge level={rule.severity} />
                    </td>
                    <td className="text-right text-text-2">{rule.priority}</td>
                    <td>{rule.critical ? <Tag>危急</Tag> : <span className="text-text-3">—</span>}</td>
                    <td className="text-right text-text-2">{rule.hitCount}</td>
                    <td>
                      <Button
                        variant="text"
                        className="ml-auto"
                        onClick={() => setSelected(rule)}
                      >
                        查看
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-text-3">
            规则只读；修改阈值需编辑种子规则并重启，且应完成医学复核与评测。
          </p>
        </>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.name}` : "规则详情"}
      >
        {selected ? (
          <div className="space-y-5 text-sm">
            <dl className="grid grid-cols-2 gap-2 text-text-2">
              <div>编码：{selected.code}</div>
              <div>版本：{selected.version}</div>
              <div>级别：{selected.severity}</div>
              <div>优先级：{selected.priority}</div>
              <div>作用域：{selected.scope}</div>
              <div>命中：{selected.hitCount}</div>
            </dl>
            <section>
              <h3 className="mb-2 text-sm font-medium text-text">条件 JSON</h3>
              <pre className="max-h-64 overflow-auto rounded border border-line bg-bg-subtle p-3 text-xs leading-5 text-text-2">
                {JSON.stringify(selected.condition, null, 2)}
              </pre>
            </section>
            <section>
              <h3 className="mb-1 text-sm font-medium text-text">解释模板</h3>
              <p className="text-sm leading-6 text-text-2">{selected.explainTemplate}</p>
            </section>
            <section>
              <h3 className="mb-1 text-sm font-medium text-text">建议模板</h3>
              <p className="text-sm leading-6 text-text-2">{selected.actionTemplate}</p>
            </section>
            <section>
              <h3 className="mb-1 text-sm font-medium text-text">来源</h3>
              <p className="text-sm leading-6 text-text-2">{selected.sourceRef ?? "—"}</p>
            </section>
            <p className="text-xs leading-5 text-text-3">
              规则结论只做风险提示；阈值需按实验室报告配置并由医学背景人员复核。
            </p>
          </div>
        ) : null}
      </Drawer>
    </>
  );
}
