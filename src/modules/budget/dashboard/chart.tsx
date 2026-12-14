"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Surface } from "@/components/ui/wallet-primitives";
import { formatCompactIdr } from "@/modules/account/settings/format";
import { money } from "@/modules/ledger/domain/presentation";

type Series = { key: string; label: string; color: string; dash?: string };
type Row = { day: string } & Record<string, string>;

export function MoneyChart({
  title,
  rows,
  series,
  bars = false,
  names,
}: {
  title: string;
  rows: Row[];
  series: Series[];
  bars?: boolean;
  names?: boolean;
}) {
  if (!rows.length) {
    return (
      <Surface className="grid gap-2">
        <h3 className="serif text-2xl text-[var(--ink)]">{title}</h3>
        <p className="sub">No records to chart yet.</p>
      </Surface>
    );
  }
  const label = (value: string) => (names ? value : value.slice(5));
  const points = rows.map((row) => ({
    day: label(row.day),
    ...Object.fromEntries(series.map(({ key }) => [key, Number(row[key])])),
  }));
  const values = rows.flatMap((row) => series.map(({ key }) => Number(row[key])));
  const lower = Math.min(0, ...values);
  const upper = Math.max(0, ...values);
  const axis = (value: number) => formatCompactIdr(Math.round(value).toString());
  const Chart = bars ? BarChart : LineChart;

  return (
    <Surface className="grid gap-3">
      <h3 className="serif text-2xl text-[var(--ink)]">{title}</h3>
      <div className="finance-chart">
        <ResponsiveContainer width="100%" height={220} initialDimension={{ width: 300, height: 220 }}>
          <Chart data={points} accessibilityLayer>
            <CartesianGrid stroke="rgba(255,240,220,0.1)" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#a79e93" }} minTickGap={18} />
            <YAxis
              width={64}
              tickFormatter={axis}
              tick={{ fontSize: 10, fill: "#a79e93" }}
              tickCount={4}
              domain={[lower, upper === lower ? 1 : upper]}
            />
            <Tooltip
              content={({ active, label: current, payload }) => {
                if (!active || !payload?.length) return null;
                const row = rows.find((entry) => label(entry.day) === current);
                return row ? (
                  <div className="rounded-xl border border-[var(--line)] bg-[#221f1c] px-3 py-2 text-xs text-[var(--ink)] shadow-lg">
                    <p className="font-semibold text-[var(--mute)]">{current}</p>
                    {series.map(({ key, label: seriesLabel }) => (
                      <p key={key} className="num mt-0.5">
                        {seriesLabel} · {money(row[key], "en-GB")}
                      </p>
                    ))}
                  </div>
                ) : null;
              }}
            />
            <Legend />
            {series.map(({ key, color, label: seriesLabel, dash }) =>
              bars ? (
                <Bar key={key} dataKey={key} fill={color} name={seriesLabel} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              ) : (
                <Line
                  key={key}
                  dataKey={key}
                  stroke={color}
                  name={seriesLabel}
                  strokeDasharray={dash}
                  strokeWidth={2.2}
                  dot={rows.length === 1}
                  isAnimationActive={false}
                />
              ),
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
      <details>
        <summary className="sub cursor-pointer">View chart data</summary>
        <div className="finance-table mt-2">
          <table>
            <thead>
              <tr>
                <th>{names ? "Category" : "Date"}</th>
                {series.map(({ key, label: seriesLabel }) => (
                  <th key={key}>{seriesLabel}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.day}>
                  <th scope="row">{row.day}</th>
                  {series.map(({ key }) => (
                    <td key={key} className="num">
                      {money(row[key], "en-GB")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Surface>
  );
}
