import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Layers,
  TriangleAlert,
  Wallet,
  ChartLine,
  Zap,
  TrendingUp,
} from "lucide-react";
import type { Report } from "../api.js";
import {
  format,
  dateLabel,
  hasIsolatedPoint,
  insightWindow,
} from "../format.js";

const metrics = [
  ["requests", "Total Requests", Layers, "#2563eb"],
  ["rate", "Overall Error Rate", TriangleAlert, "#e45c37"],
  ["cost", "Total Infrastructure Cost", Wallet, "#009780"],
] as const;
const trends = [
  ["requests", "Requests", "Reported request volume", "#2563eb"],
  ["rate", "Error rate", "Weighted daily error rate", "#e45c37"],
  ["latency", "P95 latency", "Highest reported P95 each day (ms)", "#7554d9"],
] as const;
type Summary = Report["summary"];
function Plot({
  daily,
  field,
  color,
  mini = false,
}: {
  daily: Summary["daily"];
  field: "requests" | "rate" | "cost" | "latency";
  color: string;
  mini?: boolean;
}) {
  const id = field + (mini ? "mini" : "main");
  return (
    <div style={{ height: mini ? 54 : 222, width: mini ? "32%" : "100%" }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={daily}
          margin={{ left: 4, right: 10, top: 8, bottom: 2 }}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          {!mini && (
            <CartesianGrid
              vertical={false}
              strokeDasharray="4 4"
              stroke="#dde4ef"
            />
          )}
          {!mini && (
            <XAxis
              dataKey="date"
              tickFormatter={dateLabel}
              minTickGap={24}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
            />
          )}
          {!mini && (
            <YAxis
              tickFormatter={(n) =>
                field === "rate"
                  ? Number(n.toFixed(3)) + "%"
                  : Intl.NumberFormat("en", {
                      notation: "compact",
                      maximumFractionDigits: 2,
                    }).format(n)
              }
              axisLine={false}
              tickLine={false}
              width={54}
            />
          )}
          {!mini && (
            <Tooltip
              filterNull={false}
              content={({ active, label }) => {
                const day = daily.find((d) => d.date === label);
                return active && day ? (
                  <div className="panel p-3">
                    {day.date} · {day.coverage} reporting
                    <br />
                    <b>{format(day[field], field)}</b>
                  </div>
                ) : null;
              }}
            />
          )}
          <Area
            type="linear"
            dataKey={field}
            fill={"url(#" + id + ")"}
            stroke={color}
            strokeWidth={2.3}
            connectNulls={false}
            dot={
              hasIsolatedPoint(daily.map((d) => d[field]))
                ? { r: mini ? 2 : 3, fill: color }
                : false
            }
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Performance({
  summary,
  insights,
  index,
  choose,
}: Pick<Report, "summary" | "insights"> & {
  index: number;
  choose: (value: number) => void;
}) {
  const [field, , description, color] = trends[index];
  return (
    <>
      <section className="grid md:grid-cols-3 gap-4">
        {metrics.map(([key, label, Icon, tint]) => (
          <article key={key} className="panel p-5">
            <div className="flex items-center gap-2 font-medium">
              <span
                className="rounded-lg p-2"
                style={{ color: tint, background: tint + "12" }}
              >
                <Icon size={18} />
              </span>
              {label}
            </div>
            <div className="flex justify-between items-center mt-2">
              <strong className="text-[clamp(21px,2.2vw,32px)] tracking-tight">
                {format(summary[key], key)}
              </strong>
              <Plot mini daily={summary.daily} field={key} color={tint} />
            </div>
          </article>
        ))}
      </section>
      <div className="grid lg:grid-cols-[2fr_1fr] gap-4">
        <section className="panel min-w-0 p-5">
          <div className="flex justify-between gap-3 flex-wrap mb-4">
            <div>
              <h2>
                <ChartLine />
                Performance trends
              </h2>
              <p>{description}</p>
            </div>
            <div className="flex bg-slate-100 p-1 rounded-lg self-start">
              {trends.map(([k, label], i) => (
                <button
                  key={k}
                  aria-pressed={i === index}
                  onClick={() => choose(i)}
                  className="px-3 py-1.5 rounded-md text-xs font-medium aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {summary.daily.some((d) => d[field] !== null) ? (
            <Plot daily={summary.daily} field={field} color={color} />
          ) : (
            <p>No valid observations</p>
          )}
        </section>
        <section className="panel p-5">
          <h2>
            <Zap />
            Operational insights <small>{insights.length}</small>
          </h2>
          <p>
            {insightWindow(summary.daily.length, summary.comparisonAvailable)}
          </p>
          <div className="max-h-60 overflow-auto divide-y divide-slate-100">
            {insights.map((x) => (
              <div
                key={x.service + x.title}
                className="flex items-start gap-3 py-3"
              >
                <span className="rounded-lg p-2 bg-orange-50 text-orange-600">
                  <TrendingUp size={16} />
                </span>
                <div>
                  <b>
                    {x.service} · {x.title}
                  </b>
                  <p>{x.detail}</p>
                </div>
              </div>
            ))}
            {!insights.length && (
              <p className="py-6">
                {summary.daily.length < 7
                  ? "Select at least 7 days to check sustained latency and 14 days to compare weeks."
                  : summary.comparisonAvailable
                    ? "No alerts for the selected period."
                    : "No sustained latency alerts. Weekly comparisons need 14 days with at least 5 usable days per week."}
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
