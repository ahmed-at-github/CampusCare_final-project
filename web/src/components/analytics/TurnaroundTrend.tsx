import type { ReactElement } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyTurnaround } from "./analytics-types";
import { formatCount, formatDays } from "./format";

export function TurnaroundTrend({ months }: { months: MonthlyTurnaround[] }): ReactElement {
  const closedCount = months.reduce((sum, month) => sum + month.closedCount, 0);
  const firstMonth = months[0]?.fullLabel;
  const lastMonth = months.at(-1)?.fullLabel;

  return <section className="panel analytics-trend" aria-labelledby="analytics-trend-title">
    <div className="analytics-section-heading">
      <div><h2 id="analytics-trend-title">Monthly turn-around</h2><p>Median days from submission to closure</p></div>
      <span className="analytics-period">Last 12 months</span>
    </div>
    <p className="analytics-chart-range">{firstMonth} – {lastMonth} <span>· Asia/Dhaka</span></p>
    {closedCount > 0 ? <div className="analytics-chart" aria-describedby="analytics-trend-note">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 600, height: 240 }}>
        <LineChart data={months} accessibilityLayer title="Median turn-around in days by closure month" margin={{ top: 12, right: 16, bottom: 4, left: -22 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="4 4" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={18} tickMargin={12} tick={{ fill: "var(--color-text-secondary)", fontSize: 12 }} />
          <YAxis axisLine={false} tickLine={false} tickMargin={8} tick={{ fill: "var(--color-text-secondary)", fontSize: 12 }} domain={[0, "auto"]} />
          <Tooltip content={({ active, label }): ReactElement | null => {
            const month = months.find((item) => item.label === label);
            if (!active || !month) return null;
            return <div className="analytics-tooltip"><strong>{month.fullLabel}</strong><span>{month.medianDays === null ? "No closures" : `${formatDays(month.medianDays * 24)} days median`}</span><span>{formatCount(month.closedCount)} closed cases</span></div>;
          }} />
          <Line type="linear" dataKey="medianDays" name="Median days" stroke="var(--color-accent-dark)" strokeWidth={3} dot={{ r: 3, fill: "var(--color-surface)", strokeWidth: 2 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div> : <div className="analytics-inline-empty"><strong>No closures in these 12 months</strong><p>Monthly medians appear when cases are closed.</p></div>}
    <p className="analytics-footnote" id="analytics-trend-note">{formatCount(closedCount)} closed cases in this period. Gaps mean no closures. The current month is partial.</p>
    <details className="analytics-data-disclosure">
      <summary>View monthly data</summary>
      <table className="analytics-table analytics-month-table"><caption>Monthly turn-around by closure month, Asia/Dhaka</caption><thead><tr><th scope="col">Month</th><th scope="col">Median days</th><th scope="col">Closed cases</th></tr></thead><tbody>{months.map((month) => <tr key={month.month}><th scope="row">{month.fullLabel}</th><td>{formatDays(month.medianDays === null ? null : month.medianDays * 24)}</td><td>{formatCount(month.closedCount)}</td></tr>)}</tbody></table>
    </details>
  </section>;
}
