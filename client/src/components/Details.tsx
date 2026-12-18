import { Server, ShieldAlert, Box } from "lucide-react";
import type { Report } from "../api.js";
import { format, dateLabel } from "../format.js";
const categories = {
  duplicate: "Duplicates removed",
  cost: "Invalid costs",
  latency: "Missing P95",
  missing: "Missing service days",
  suspicious: "Suspicious records",
  invalid: "Other invalid rows",
};
export function Details({ summary }: Pick<Report, "summary">) {
  const { warning, critical } = summary.thresholds;
  return (
    <>
      <section className="panel overflow-hidden">
        <h2 className="p-5">
          <Server />
          Service health overview <small>{summary.services.length}</small>
        </h2>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {[
                  "Service",
                  "Region",
                  "Requests",
                  "Errors",
                  "Error rate",
                  "Latest P95",
                  "Cost",
                  "Health",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summary.services.map((s) => (
                <tr key={s.service}>
                  <td>
                    <b className="flex gap-2 items-center">
                      <Box size={16} className="text-blue-500" />
                      {s.service}
                    </b>
                  </td>
                  <td>{s.region || "\u2014"}</td>
                  {(
                    ["requests", "errors", "rate", "latency", "cost"] as const
                  ).map((k) => (
                    <td key={k}>
                      {format(s[k], k)}
                      {k === "latency" && s.latest && (
                        <span className="text-xs text-slate-500 ml-2">
                          {dateLabel(s.latest)}
                        </span>
                      )}
                    </td>
                  ))}
                  <td>
                    <span className="badge" data-status={s.status}>
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 pb-4">
          Review thresholds, not SLAs. Warning at {warning.rate}% errors or{" "}
          {warning.latency} ms P95. Critical at {critical.rate}% or{" "}
          {critical.latency} ms.
        </p>
      </section>
    </>
  );
}

export function DataQuality({ issues }: Pick<Report, "issues">) {
  const globalCount = issues.filter((i) => i.scope === "global").length;
  return (
    <section id="quality" className="panel p-5">
      <h2>
        <ShieldAlert />
        Data quality
      </h2>
      {globalCount > 0 && (
        <p>
          Global issues without a usable date ({globalCount}) are included
          across all date ranges.
        </p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 my-4">
        {Object.entries(categories).map(([key, label]) => (
          <div key={key}>
            <strong className="block text-xl">
              {issues.filter((i) => i.kind === key).length}
            </strong>
            {label}
          </div>
        ))}
      </div>
      {!!issues.length && (
        <details>
          <summary className="cursor-pointer text-blue-700">
            Review affected records
          </summary>
          <ul className="max-h-72 overflow-auto">
            {issues.map((i, n) => (
              <li key={n} className="mt-3">
                <b>
                  {i.scope === "global" ? "Global (undated)" : i.date} &middot;{" "}
                  {i.service || "Unknown service"}
                </b>{" "}
                &mdash; {i.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
