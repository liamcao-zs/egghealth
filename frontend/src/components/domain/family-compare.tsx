import { useEffect, useState } from "react";
import { ApiError, indicatorApi, memberApi } from "../../lib/api";
import type { CompareResponse, Indicator, Member } from "../../lib/types";
import { Button, EmptyState, Select } from "../ui";

const flagText: Record<string, string> = {
  H: "偏高",
  L: "偏低",
  N: "正常",
  UNKNOWN: "待确认",
};

export function FamilyCompare({ members }: { members: Member[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);
  const [data, setData] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [indicators, setIndicators] = useState<Indicator[]>([]);

  useEffect(() => {
    setSelected((current) => {
      const valid = current.filter((id) => members.some((member) => member.id === id));
      if (valid.length >= 2) return valid;
      return members.slice(0, 5).map((member) => member.id);
    });
  }, [members]);

  useEffect(() => {
    let alive = true;
    indicatorApi
      .list({ enabled: true })
      .then((response) => {
        if (alive) setIndicators(response.items);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const run = async (memberIds = selected, nextCodes = codes) => {
    if (memberIds.length < 2) {
      setError("请选择至少 2 名成员。");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await memberApi.compare(memberIds, nextCodes);
      setData(response);
      setCodes(response.codes);
    } catch (apiError) {
      setError(
        apiError instanceof ApiError ? apiError.problem.detail : "对比失败，请稍后重试。",
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleMember = (id: string) => {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length >= 5
          ? current
          : [...current, id],
    );
  };

  const rowHasDifference = (values: CompareResponse["rows"][number]["values"]) =>
    new Set(values.map((value) => value.value).filter((value) => value !== null)).size > 1;

  return (
    <section className="eh-card">
      <div className="eh-card-head">
        <div>
          <h2>家庭横向对比</h2>
          <p className="mt-0.5 text-xs text-text-2">
            选 2–5 名成员，对照最近一次已确认报告。
          </p>
        </div>
        <div className="eh-card-actions">
          <Button variant="primary" onClick={() => void run()} loading={loading}>
            对比最近异常
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {members.map((member) => {
          const active = selected.includes(member.id);
          return (
            <button
              key={member.id}
              type="button"
              aria-pressed={active}
              className={`eh-chip ${active ? "is-active" : ""}`}
              onClick={() => toggleMember(member.id)}
            >
              <span
                className={`inline-block h-3 w-3 rounded-[2px] border ${
                  active
                    ? "border-accent bg-accent text-paper"
                    : "border-line-strong bg-paper"
                }`}
                aria-hidden="true"
              />
              {member.name}
            </button>
          );
        })}
      </div>

      {error ? (
        <p className="mt-3 border-l border-line-strong pl-3 text-sm text-text-2" role="alert">
          错误：{error}
        </p>
      ) : null}

      {data ? (
        data.rows.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="没有可对比的指标"
              description="所选成员最近报告中没有共同可对比的异常项。可换一组指标或先录入报告。"
            />
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {codes.map((code) => (
                <span key={code} className="eh-chip is-active">
                  {data.rows.find((row) => row.indicatorCode === code)?.indicatorName ?? code}
                  {codes.length > 1 ? (
                    <button
                      type="button"
                      className="text-text-2 hover:text-text"
                      aria-label={`移除 ${
                        data.rows.find((row) => row.indicatorCode === code)?.indicatorName ??
                        code
                      }`}
                      onClick={() => {
                        const next = codes.filter((item) => item !== code);
                        setCodes(next);
                        void run(selected, next);
                      }}
                    >
                      ×
                    </button>
                  ) : null}
                </span>
              ))}
              {codes.length < 5 ? (
                <Select
                  className="w-40"
                  value=""
                  aria-label="添加对比指标"
                  onChange={(event) => {
                    if (!event.target.value) return;
                    const next = [...codes, event.target.value];
                    setCodes(next);
                    void run(selected, next);
                  }}
                >
                  <option value="">+ 添加指标</option>
                  {indicators
                    .filter((indicator) => !codes.includes(indicator.code))
                    .map((indicator) => (
                      <option key={indicator.code} value={indicator.code}>
                        {indicator.name}
                      </option>
                    ))}
                </Select>
              ) : null}
            </div>

            <div className="mt-4 overflow-x-auto rounded-tight border border-line">
              <table className="eh-report-table min-w-[560px]">
                <thead>
                  <tr>
                    <th scope="col">指标</th>
                    {data.members.map((member) => (
                      <th key={member.id} scope="col">
                        {member.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.indicatorCode}>
                      <th scope="row" className="text-left text-sm font-normal text-text-2">
                        {row.indicatorName}
                        <span className="ml-1 text-xs text-text-3">{row.unit}</span>
                      </th>
                      {row.values.map((value) => (
                        <td key={value.memberId}>
                          {value.value === null ? (
                            <span className="text-sm text-text-3">
                              {value.applicable ? "不适用" : "无记录"}
                            </span>
                          ) : (
                            <>
                              <span
                                className={
                                  rowHasDifference(row.values)
                                    ? "text-sm font-medium text-text"
                                    : "text-sm text-text"
                                }
                              >
                                {value.value} {row.unit}
                              </span>
                              <span className="ml-1 text-xs text-text-3">
                                {flagText[value.flag] ?? value.flag}
                              </span>
                              <p className="text-2xs text-text-3">
                                {value.date}
                                {value.refLower !== null || value.refUpper !== null
                                  ? ` · 参考 ${value.refLower ?? "—"}–${value.refUpper ?? "—"}`
                                  : ""}
                              </p>
                            </>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-text-2">
              差异值只加粗，不染色；参考区间不适用时显示「不适用」。
            </p>
          </>
        )
      ) : null}
    </section>
  );
}
