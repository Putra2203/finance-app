"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/primitives";
import { money } from "@/modules/ledger/domain/presentation";

type Series = { key: string; label: string; color: string; dash?: string };
type Row = { day: string } & Record<string, string>;

export function MoneyChart({ title, rows, series, bars = false, names }: {
  title: string; rows: Row[]; series: Series[]; bars?: boolean; names?: boolean;
}) {
  if (!rows.length) return <Card className="form-stack"><h3>{title}</h3><p className="subtle">Belum ada catatan untuk ditampilkan.</p></Card>;
  const label = (value: string) => names ? value : value.slice(5);
  const points = rows.map((row) => ({
    day: label(row.day),
    ...Object.fromEntries(series.map(({ key }) => [key, Number(row[key])])),
  }));
  const values = rows.flatMap((row) => series.map(({ key }) => Number(row[key])));
  const lower = Math.min(0, ...values);
  const upper = Math.max(0, ...values);
  const axis = (value: number) => "Rp" + new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(value);
  const Chart = bars ? BarChart : LineChart;

  return <Card className="form-stack">
    <h3>{title}</h3>
    <div className="finance-chart">
      <ResponsiveContainer width="100%" height={220} initialDimension={{ width: 300, height: 220 }}>
        <Chart data={points} accessibilityLayer>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--mute)" }} minTickGap={18} />
          <YAxis width={64} tickFormatter={axis} tick={{ fontSize: 10, fill: "var(--mute)" }} tickCount={4} domain={[lower, upper === lower ? 1 : upper]} />
          <Tooltip content={({ active, label: current, payload }) => {
            if (!active || !payload?.length) return null;
            const row = rows.find((entry) => label(entry.day) === current);
            return row ? <div className="card"><p>{current}</p>{series.map(({ key, label }) =>
              <p key={key}>{label} · {money(row[key], "id-ID")}</p>)}</div> : null;
          }} />
          <Legend />
          {series.map(({ key, color, label, dash }) => bars
            ? <Bar key={key} dataKey={key} fill={color} name={label} isAnimationActive={false} />
            : <Line key={key} dataKey={key} stroke={color} name={label} strokeDasharray={dash}
                strokeWidth={2} dot={rows.length === 1} isAnimationActive={false} />)}
        </Chart>
      </ResponsiveContainer>
    </div>
    <details><summary className="subtle">Lihat data grafik</summary>
      <div className="finance-table"><table><thead><tr><th>{names ? "Kategori" : "Tanggal"}</th>
        {series.map(({ key, label }) => <th key={key}>{label}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.day}><th scope="row">{row.day}</th>
          {series.map(({ key }) => <td key={key}>{money(row[key], "id-ID")}</td>)}</tr>)}</tbody></table></div>
    </details>
  </Card>;
}
