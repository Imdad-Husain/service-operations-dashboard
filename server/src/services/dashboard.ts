import type { Usage, Filters } from "../types.js";
import type { clean } from "./clean.js";
import { calendar, normalize } from "../utils.js";

export const thresholds = {
  warning: { rate: 0.5, latency: 400 },
  critical: { rate: 1, latency: 1000 },
};
function sum(values: number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
}
export function totals(rows: Usage[]) {
  const requests = sum(rows.flatMap((x) => x.requests ?? [])),
    errors = sum(rows.flatMap((x) => x.errors ?? []));
  const paired = rows.filter(
    (x) => x.requests !== null && x.errors !== null && x.errors <= x.requests,
  );
  const denominator = sum(paired.flatMap((x) => x.requests ?? []));
  const cents = sum(
    rows.flatMap((x) =>
      x.cost_usd === null ? [] : Math.round(x.cost_usd * 100),
    ),
  );
  return {
    requests,
    errors,
    rate: denominator
      ? ((sum(paired.flatMap((x) => x.errors ?? [])) ?? 0) / denominator) * 100
      : null,
    cost: cents === null ? null : cents / 100,
  };
}
function worst(rows: Usage[]) {
  const values = rows.flatMap((x) => x.p95_ms ?? []);
  return values.length ? Math.max(...values) : null;
}
function status(rate: number | null, latency: number | null) {
  if (rate === null || latency === null) return "Insufficient Data";
  for (const [name, limit] of [
    ["Critical", thresholds.critical],
    ["Warning", thresholds.warning],
  ] as const)
    if (rate >= limit.rate || latency >= limit.latency) return name;
  return "Healthy";
}
function week(groups: Usage[][]) {
  const latency = groups.flatMap((g) => worst(g) ?? []);
  const paired = groups.filter((g) => totals(g).rate !== null);
  return {
    latency: latency.length >= 5 ? sum(latency)! / latency.length : null,
    rate: paired.length >= 5 ? totals(paired.flat()).rate : null,
  };
}
export function dashboard(
  source: ReturnType<typeof clean>,
  filters: Filters = {},
) {
  const query = normalize(filters.search);
  const matches = (x: Pick<Usage, "service" | "region">) =>
    (!filters.service || normalize(filters.service) === x.service) &&
    (x.service.includes(query) || x.region.includes(query));
  const inRange = (x: { date: string }) =>
    (!filters.from || x.date >= filters.from) &&
    (!filters.to || x.date <= filters.to);
  const scope = source.rows.filter(matches),
    rows = scope.filter(inRange);
  const days = calendar(
    filters.from && filters.from > source.from ? filters.from : source.from,
    filters.to && filters.to < source.to ? filters.to : source.to,
  );
  const issues = source.issues.filter(
    (x) => matches(x) && (x.scope === "global" || inRange(x)),
  );
  let comparisonAvailable = false;
  const insights: { service: string; title: string; detail: string }[] = [];
  const services = [...new Set(scope.map((x) => x.service))].map((service) => {
    const records = rows.filter((x) => x.service === service);
    const region = [
      ...new Set(
        scope.filter((x) => x.service === service).map((x) => x.region),
      ),
    ].join(", ");
    const groups = days.map((date) => {
      const group = records.filter((x) => x.date === date);
      if (!group.length)
        issues.push({
          scope: "dated",
          service,
          date,
          region,
          kind: "missing",
          message: "No report. Traffic is unknown.",
        });
      return group;
    });
    const latest = records.findLast((x) => x.p95_ms !== null)?.date;
    const latency = worst(records.filter((x) => x.date === latest));
    const stats = totals(records);
    const alert = (title: string, detail: string) =>
      insights.push({ service, title, detail });
    if (groups.length >= 14) {
      const a = week(groups.slice(-14, -7)),
        b = week(groups.slice(-7));
      comparisonAvailable ||=
        (a.rate !== null && b.rate !== null) ||
        (a.latency !== null && b.latency !== null);
      if (
        a.latency !== null &&
        b.latency !== null &&
        b.latency >= a.latency * 1.25 &&
        b.latency - a.latency >= 50
      )
        alert(
          "Latency rising",
          "Mean daily P95 rose from " +
            Math.round(a.latency) +
            " to " +
            Math.round(b.latency) +
            " ms.",
        );
      if (a.rate !== null && b.rate !== null && b.rate - a.rate >= 0.25)
        alert(
          "Error rate rising",
          "Weighted errors rose from " +
            a.rate.toFixed(2) +
            "% to " +
            b.rate.toFixed(2) +
            "%.",
        );
    }
    const slow = groups
      .slice(-7)
      .flatMap((g) => worst(g) ?? [])
      .filter((value) => value >= thresholds.warning.latency).length;
    if (groups.length >= 7 && slow >= 5)
      alert(
        "Sustained latency",
        slow +
          " of the last 7 days reached " +
          thresholds.warning.latency +
          " ms P95 or higher.",
      );
    return {
      service,
      region,
      ...stats,
      latest,
      latency,
      status: status(stats.rate, latency),
    };
  });
  const daily = days.map((date) => {
    const group = rows.filter((x) => x.date === date);
    return {
      date,
      ...totals(group),
      latency: worst(group),
      coverage: new Set(group.map((x) => x.service)).size,
    };
  });
  return {
    rows,
    issues,
    insights,
    summary: {
      ...totals(rows),
      daily,
      services,
      thresholds,
      comparisonAvailable,
    },
  };
}
