import { test, expect } from "vitest";
import { clean } from "../services/clean.js";
import { dashboard, totals } from "../services/dashboard.js";
const row = {
  service: " Pay ",
  region: "EU",
  date: "2026-10-01",
  requests: 10,
  errors: 1,
  cost_usd: 5,
  p95_ms: 100,
};
test("normalizes without mutating input", () => {
  expect(clean([row]).rows[0].service).toBe("pay");
  expect(row.service).toBe(" Pay ");
});
test("deduplicates before normalization", () => {
  const data = clean([row, { ...row }, { ...row, service: "pay" }]);
  expect(data.rows).toHaveLength(2);
  expect(data.issues.filter((x) => x.kind === "duplicate")).toHaveLength(1);
});
test("different measurements on same day survive and are flagged", () => {
  const data = clean([row, { ...row, requests: 11 }]);
  expect(totals(data.rows).requests).toBe(21);
  expect(data.issues.filter((x) => x.kind === "suspicious")).toHaveLength(2);
});
test("missing latency produces gap and falls back to latest valid day", () => {
  const d = dashboard(
    clean([row, { ...row, date: "2026-10-02", p95_ms: null }]),
  );
  expect(d.rows[1].p95_ms).toBeNull();
  expect(d.summary.daily[1].latency).toBeNull();
  expect(d.summary.services[0].latest).toBe(row.date);
  expect(d.issues[0].kind).toBe("latency");
});
test("negative costs excluded", () => {
  const d = dashboard(clean([row, { ...row, cost_usd: -10 }]));
  expect(d.summary.cost).toBe(5);
  expect(d.issues[0].kind).toBe("cost");
});
test("weighted rates on comparable observations", () => {
  expect(
    totals([
      row,
      { ...row, requests: 990, errors: 9 },
      { ...row, errors: null },
    ]).rate,
  ).toBe(1);
});
test("missing day has no fabricated values", () => {
  const d = dashboard(clean([row, { ...row, date: "2026-10-03" }]));
  expect(d.issues[0]).toMatchObject({ kind: "missing", date: "2026-10-02" });
  expect(d.summary.daily[1].requests).toBeNull();
});
test("inclusive filters with region search", () => {
  const data = clean([
    row,
    { ...row, service: "test" },
    { ...row, date: "2026-10-02" },
  ]);
  expect(
    dashboard(data, {
      service: "PAY",
      from: row.date,
      to: row.date,
      search: "eu",
    }).rows,
  ).toHaveLength(1);
  expect(dashboard(data, { search: "us" }).rows).toEqual([]);
});
test("empty input", () => {
  expect(dashboard(clean([])).summary).toMatchObject({
    services: [],
    daily: [],
    rate: null,
    requests: null,
    cost: null,
  });
});
test("bad numbers and dates", () => {
  const data = clean([
    null,
    { ...row, date: "2026-02-30" },
    { ...row, requests: "5", errors: -1, cost_usd: Infinity },
  ]);
  expect(data.rows).toHaveLength(1);
  expect(totals(data.rows)).toMatchObject({
    rate: null,
    cost: null,
    requests: null,
    errors: null,
  });
});
test("sparse weeks suppress changes", () => {
  const series = Array.from({ length: 14 }, (_, i) => ({
    ...row,
    date: "2026-10-" + String(i + 1).padStart(2, "0"),
    p95_ms: i < 7 ? 100 : 250,
  }));
  expect(dashboard(clean(series)).insights).toHaveLength(1);
  expect(
    dashboard(clean(series.filter((_, i) => i === 0 || i > 4))).insights,
  ).toHaveLength(0);
});

test("sustained latency requires a full week but only five slow observations", () => {
  const source = clean(
    Array.from({ length: 7 }, (_, i) => ({
      ...row,
      date: "2026-10-0" + (i + 1),
      p95_ms: i < 5 ? 400 : null,
    })),
  );
  for (const to of ["2026-10-05", "2026-10-06"])
    expect(dashboard(source, { to }).insights).toEqual([]);
  expect(dashboard(source).insights.map((i) => i.title)).toEqual([
    "Sustained latency",
  ]);
});
test("comparisons require two usable windows for the same metric", () => {
  const series = Array.from({ length: 14 }, (_, i) => ({
    ...row,
    date: "2026-10-" + String(i + 1).padStart(2, "0"),
    errors: i < 7 ? 0 : 1,
    p95_ms: null,
  }));
  const source = clean(series);
  expect(
    dashboard(source, { to: "2026-10-13" }).summary.comparisonAvailable,
  ).toBe(false);
  expect(dashboard(source).summary.comparisonAvailable).toBe(true);
  expect(dashboard(source).insights[0].title).toBe("Error rate rising");
  const sparse = dashboard(clean(series.slice(0, 1).concat(series.slice(4))));
  expect(sparse.summary.comparisonAvailable).toBe(false);
  expect(sparse.insights).toEqual([]);
});
test("global warnings survive dates but respect service and region filters", () => {
  const source = clean([
    row,
    { ...row, date: "2026-10-02", cost_usd: -1 },
    { ...row, date: undefined },
    { ...row, date: "2026-02-30" },
    { ...row, service: "other", date: "" },
  ]);
  const dates = { from: row.date, to: row.date };
  const { issues } = dashboard(source, {
    ...dates,
    service: "pay",
    search: "EU",
  });
  expect(issues.map((i) => i.scope)).toEqual(["global", "global"]);
  expect(dashboard(source, { ...dates, search: "other" }).issues).toHaveLength(
    1,
  );
  expect(dashboard(source, { ...dates, search: "us" }).issues).toEqual([]);
  expect(
    dashboard(source).issues.filter((i) => i.scope === "dated"),
  ).toHaveLength(1);
});
test("zero traffic cannot establish a rate", () => {
  expect(totals([{ ...row, requests: 0, errors: 0 }])).toMatchObject({
    rate: null,
    requests: 0,
    errors: 0,
  });
});
test("errors above requests are flagged and excluded from comparable pairs", () => {
  const d = dashboard(clean([row, { ...row, date: "2026-10-02", errors: 15 }]));
  expect(d.summary).toMatchObject({ requests: 20, errors: 16, rate: 10 });
  expect(d.summary.daily[1].rate).toBeNull();
  expect(d.issues[0]).toMatchObject({ kind: "suspicious", scope: "dated" });
});
test.each([
  [49, 399, "Healthy"],
  [50, 399, "Warning"],
  [99, 400, "Warning"],
  [100, 399, "Critical"],
  [0, 400, "Warning"],
  [0, 999, "Warning"],
  [0, 1000, "Critical"],
  [0, null, "Insufficient Data"],
] as const)(
  "health at %s errors per 10k and %s ms",
  (errors, p95_ms, status) => {
    expect(
      dashboard(clean([{ ...row, requests: 10000, errors, p95_ms }])).summary
        .services[0].status,
    ).toBe(status);
  },
);
