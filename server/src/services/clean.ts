import type { Usage, Issue } from "../types.js";
import { normalize, validDate } from "../utils.js";

function number(value: unknown, count = false) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    (!count || Number.isSafeInteger(value))
    ? value
    : null;
}

export function clean(raw: unknown[]) {
  const rows: Usage[] = [],
    issues: Issue[] = [],
    seen = new Set<string>();
  for (const entry of raw) {
    const x = (entry && typeof entry === "object" ? entry : {}) as Record<
      string,
      unknown
    >;
    const service = normalize(x.service),
      region = normalize(x.region),
      date = typeof x.date === "string" ? x.date : "";
    const dated = validDate(date);
    const warn = (kind: Issue["kind"], message: string) =>
      issues.push({
        date,
        service,
        region,
        kind,
        message,
        scope: dated ? "dated" : "global",
      });
    const key = JSON.stringify(
      Object.entries(x).sort(([a], [b]) => a.localeCompare(b)),
    );
    if (seen.has(key)) {
      warn("duplicate", "Exact copy removed.");
      continue;
    }
    seen.add(key);
    if (!service || !dated) {
      warn(
        "invalid",
        !dated
          ? "Missing or invalid date. Row excluded."
          : "Missing service name. Row excluded.",
      );
      continue;
    }
    const requests = number(x.requests, true),
      errors = number(x.errors, true),
      p95_ms = number(x.p95_ms),
      cost_usd = number(x.cost_usd);
    if (cost_usd === null)
      warn("cost", "Invalid cost (" + String(x.cost_usd) + ") excluded.");
    if (p95_ms === null)
      warn("latency", "P95 unavailable. Omitted from latency calculations.");
    if (!region || requests === null || errors === null)
      warn(
        "invalid",
        "Missing region or invalid counts. Unavailable values excluded.",
      );
    rows.push({ date, service, region, requests, errors, p95_ms, cost_usd });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  for (const row of rows) {
    const peers = rows.filter((x) => x.service === row.service);
    const volumes = peers
      .flatMap((x) => x.requests ?? [])
      .sort((a, b) => a - b);
    const reasons = [];
    if (
      peers.some(
        (x) => x !== row && x.date === row.date && x.region === row.region,
      )
    )
      reasons.push("Distinct entries share this service, date and region");
    if (
      volumes.length >= 7 &&
      row.requests !== null &&
      row.requests > 3 * volumes[Math.floor(volumes.length / 2)]
    )
      reasons.push(
        row.requests.toLocaleString("en-US") +
          " requests exceeds 3× typical volume",
      );
    if (
      row.errors !== null &&
      row.requests !== null &&
      row.errors > row.requests
    )
      reasons.push("Errors exceed requests");
    if (reasons.length)
      issues.push({
        ...row,
        scope: "dated",
        kind: "suspicious",
        message: reasons.join(". ") + ". Record retained.",
      });
  }
  const services = [...new Set(rows.map((x) => x.service))].sort();
  return {
    rows,
    issues,
    services,
    from: rows[0]?.date ?? "",
    to: rows.at(-1)?.date ?? "",
  };
}
