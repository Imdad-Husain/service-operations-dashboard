import type { RequestHandler } from "express";
import { loadDataset } from "./services/load.js";
import { dashboard } from "./services/dashboard.js";
import { normalize, validDate } from "./utils.js";
import type { Filters } from "./types.js";
const source = loadDataset();
const { services, from, to } = source;
export const catalog: RequestHandler = (_, res) => {
  res.json({ data: { services, from, to } });
};
export const report: RequestHandler = (req, res) => {
  const q = req.query as Filters;
  if (
    Object.entries(q).some(
      ([k, v]) =>
        !["from", "to", "service", "search"].includes(k) ||
        typeof v !== "string" ||
        !v.trim() ||
        v.length > 120,
    ) ||
    [q.from, q.to].some((d) => d && !validDate(d)) ||
    (q.from && q.to && q.from > q.to) ||
    (q.service && !services.includes(normalize(q.service)))
  ) {
    res.status(400).json({
      error:
        "Check service, search and ISO dates. Start must precede or equal end.",
    });
    return;
  }
  if (from && ((q.from && q.from > to) || (q.to && q.to < from))) {
    res
      .status(400)
      .json({
        error: `Date range must overlap the dataset (${from} to ${to}).`,
      });
    return;
  }
  const { rows, summary, issues, insights } = dashboard(source, q);
  const path = req.path.toLowerCase().replace(/\/$/, "");
  res.json({
    data:
      path === "/records"
        ? rows
        : path === "/insights"
          ? { issues, insights }
          : summary,
  });
};
