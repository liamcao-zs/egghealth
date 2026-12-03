import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartTheme } from "../../lib/chart-theme";
import type { TrendPoint, TrendSeries } from "../../lib/types";

function riskColor(flag: string): string {
  if (flag === "H") return chartTheme.revisit();
  if (flag === "L") return chartTheme.attention();
  return chartTheme.accent();
}

function CustomDot(props: {
  cx?: number;
  cy?: number;
  payload?: TrendPoint;
}) {
  const { cx = 0, cy = 0, payload } = props;
  if (!payload) return null;
  if (payload.flag === "H" || payload.flag === "L") {
    const color = riskColor(payload.flag);
    return (
      <g>
        <circle cx={cx} cy={cy} r={6.5} fill="#fffcf4" stroke={color} strokeWidth={1.6} />
        <circle cx={cx} cy={cy} r={2.4} fill={color} />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={3.2} fill={chartTheme.accent()} />;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: TrendPoint }>;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded border border-line-strong bg-bg-raised px-3 py-2 text-xs text-text-2 shadow-paper">
      <p className="text-text-3">{point.date}</p>
      <p className="mt-0.5 data-font text-sm text-text">
        {point.value}
        <span className={point.flag === "H" ? "ml-1 text-risk-revisit" : point.flag === "L" ? "ml-1 text-risk-attention" : "ml-1 text-text-3"}>
          {point.flag === "H" ? "偏高" : point.flag === "L" ? "偏低" : "正常"}
        </span>
      </p>
      {point.refLower !== null || point.refUpper !== null ? (
        <p className="mt-0.5 text-text-3">
          参考 {point.refLower ?? "—"}–{point.refUpper ?? "—"}
        </p>
      ) : null}
    </div>
  );
}

export function TrendChart({
  series,
  height = 280,
}: {
  series: TrendSeries;
  height?: number;
}) {
  const points = series.points;
  if (points.length === 0) return null;
  const latestRef = [...points].reverse().find(
    (point) => point.refLower !== null || point.refUpper !== null,
  );
  const lower = latestRef?.refLower ?? null;
  const upper = latestRef?.refUpper ?? null;
  const label = `${series.indicatorName}趋势图，共 ${points.length} 个数据点`;
  return (
    <div role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart
          data={points}
          margin={{ top: 14, right: 20, bottom: 8, left: 4 }}
        >
          <CartesianGrid
            vertical={false}
            stroke={chartTheme.grid()}
            strokeDasharray="2 4"
          />
          {lower !== null && upper !== null ? (
            <ReferenceArea
              y1={lower}
              y2={upper}
              fill="var(--chart-band)"
              stroke="none"
            />
          ) : null}
          {lower !== null ? (
            <ReferenceLine
              y={lower}
              stroke="var(--chart-band-edge)"
              strokeDasharray="4 4"
              strokeWidth={1}
            />
          ) : null}
          {upper !== null ? (
            <ReferenceLine
              y={upper}
              stroke="var(--chart-band-edge)"
              strokeDasharray="4 4"
              strokeWidth={1}
            />
          ) : null}
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: chartTheme.text3() }}
            tickFormatter={(value: string) => value.slice(2, 7)}
            minTickGap={28}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={52}
            tick={{ fontSize: 11, fill: chartTheme.text3() }}
            domain={["auto", "auto"]}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: chartTheme.line() }} />
          <Line
            type="linear"
            dataKey="value"
            stroke={chartTheme.accent()}
            strokeWidth={2}
            dot={<CustomDot />}
            activeDot={{ r: 5, fill: "#fffcf4", stroke: chartTheme.accent(), strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-2xs text-text-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-5 rounded bg-accent" aria-hidden="true" />
          实测值
        </span>
        {lower !== null || upper !== null ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-5 rounded-[2px] border-y border-dashed border-accent/40 bg-accent/10"
              aria-hidden="true"
            />
            参考区间 {lower ?? "—"}–{upper ?? "—"} {series.unit}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full border border-risk-revisit bg-bg-raised"
            aria-hidden="true"
          />
          超出区间
        </span>
      </div>
    </div>
  );
}
