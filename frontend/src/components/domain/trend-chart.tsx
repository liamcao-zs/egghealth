import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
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
        <circle cx={cx} cy={cy} r={8} fill="none" stroke={color} strokeWidth={1.5} />
        <circle cx={cx} cy={cy} r={3} fill={color} />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={3} fill={chartTheme.accent()} />;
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
    <div className="rounded border border-line bg-bg px-2.5 py-2 text-xs text-text-2">
      <p className="font-medium text-text">{point.date}</p>
      <p className="mt-1">
        {point.value}
        {point.flag === "H" ? " · 偏高" : point.flag === "L" ? " · 偏低" : " · 正常"}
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
          margin={{ top: 10, right: 48, bottom: 8, left: 8 }}
        >
          <CartesianGrid vertical={false} stroke={chartTheme.grid()} strokeWidth={1} />
          {lower !== null && upper !== null ? (
            <ReferenceArea
              y1={lower}
              y2={upper}
              fill="#000"
              fillOpacity={0.04}
              stroke="none"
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
            width={48}
            tick={{ fontSize: 11, fill: chartTheme.text3() }}
            domain={["auto", "auto"]}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: chartTheme.line() }} />
          <Line
            type="linear"
            dataKey="value"
            stroke={chartTheme.accent()}
            strokeWidth={1.5}
            dot={<CustomDot />}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      {lower !== null || upper !== null ? (
        <p className="mt-1 text-right text-2xs text-text-3">
          参考区间 {lower ?? "—"}–{upper ?? "—"} {series.unit}
        </p>
      ) : null}
    </div>
  );
}
