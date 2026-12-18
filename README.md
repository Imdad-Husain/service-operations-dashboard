# Service Operations Dashboard

A morning review of eight infrastructure services across October 1–30, 2026. Start with the three fleet KPIs, inspect the daily trend, then use service health and the affected-record list to investigate a change. All figures come from the supplied snapshot.

**Example finding** — Filter to `search` and select P95 latency. Comparing October 24–30 with October 17–23, mean daily P95 increased from 331 to 1,059 ms and the weighted error rate climbed from 0.84% to 2.70%.

The React Aria service menu supports keyboard selection. In the calendar, choose a start and end date or select a preset. The last 7 and 14 days end on the latest date in the dataset. **Full range** resets just the dates. **Clear filters** also resets the service and search.

## Run locally

Use Node.js 24 and npm 11. From the repository root, install the locked dependencies once and start both servers.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173) or the URL printed by Vite. Express defaults to port 3100. Set `PORT` before starting to change the API port and development proxy together. The client uses `/api` by default. For a different API mount, set `VITE_API_BASE_URL` in `client/.env.local` before starting or building, including the API prefix without a trailing slash. A separate origin requires CORS at the upstream proxy.

| Command | Purpose |
| --- | --- |
| `npm test` | Run Vitest unit, display-format and HTTP integration tests. HTTP tests bind a temporary loopback port. |
| `npm run lint` | Run ESLint and strict TypeScript checks |
| `npm run build` | Check types, bundle the frontend and compile Express into dist |
| `npm start` | Serve the built client and API together at [localhost:3100](http://localhost:3100). Stop dev first or select a different port. |

## Architecture

A single npm package keeps scripts and versions together. The React client imports report types only from the backend. All cleaning, aggregation and alert decisions run on the server.

```text
client/src/
  main.tsx           React shell, filters and loading states
  api.ts             Debounced requests with cancellation
  components/        Recharts trends, KPI cards, service table and quality review
  style.css          Tailwind CSS and dashboard styles
  format.ts          Number, currency and UTC date formatting
server/src/
  index.ts           Node.js entry point
  routes.ts          Express routes, static files and error handling
  controllers.ts     Query validation and response selection
  services/          Dataset loading, cleaning and dashboard calculations
  types.ts, utils.ts Data contracts and calendar helpers
  tests/             Business logic and REST tests
data/
  service-usage.json Original read-only snapshot
```

Vite builds the TypeScript frontend with Tailwind and Lucide React icons. No database or background workers are needed.

## REST API

GET responses wrap results in `{ "data": ... }`. Failures use `{ "error": "message" }`. Invalid report queries return 400, unknown paths 404, unsupported write methods 405 and unexpected handler failures 500. Internal exceptions stay in server logs.

| Path | Result |
| --- | --- |
| `/api/health` | API status |
| `/api/services` | Sorted normalized services and dataset bounds |
| `/api/dashboard/summary` | Totals, daily metrics with reporting-service counts, service health and thresholds |
| `/api/records` | Cleaned, date-ordered usage rows |
| `/api/insights` | Operational alerts and individual quality issues |

The final three endpoints combine optional filters. Use a known `service`, inclusive ISO calendar dates `from` and `to`, and a case-insensitive substring `search` against service or region. Omit service for the full fleet. A range entirely outside a nonempty snapshot returns HTTP 400 with the available dates, including one-sided queries. Partially overlapping selections use only the intersection. Missing days inside the snapshot still return a successful response with unavailable metrics where no records exist. Repeated filters, unknown parameters, blank values, impossible dates and reversed ranges are rejected. No matches return empty records and unavailable metrics.

```sh
curl "http://localhost:3100/api/dashboard/summary?service=search&from=2026-10-17&to=2026-10-30"
curl "http://localhost:3100/api/records?search=eu-west"
curl "http://localhost:3100/api/insights?service=payments-api"
```

## Data audit

Express reads the JSON at startup and builds a separate in-memory collection. The original file stays untouched. Refresh retrieves the current server snapshot and shows the local fetch time. Restart Express after replacing the file. A missing or unreadable file, malformed JSON, or a root other than an array stops startup with a message identifying the file and the expected input. An empty array is valid and shows an empty dashboard.

| Observation | Treatment |
| --- | --- |
| 241 rows, one exact payments-api copy on Oct 12 | Compare original fields before normalization, ignoring key order. Keep 240 distinct rows. |
| Two distinct payments entries on Oct 19 | Trim and lowercase service and region. Keep both entries and flag both for review. The mixed-case row reports 588,035 requests, over three times typical daily volume. |
| Missing web-gateway on Oct 19 | Compare every matching service with each calendar day, including dates absent from the input. Report the gap. Attribution of the extra payments record remains unresolved. |
| Missing P95 for media-resize on Oct 5 and auth-api on Oct 15 | Preserve nulls and skip them in latency calculations. |
| Search cost of −$130.28 on Oct 9 | Exclude only the invalid amount. Preserve traffic, errors and latency. |
| Other values | No invalid dates, other unexpected service labels or invalid counts found in this snapshot. |

The catalog is inferred from observed names. An unknown spelling stays separate. Blank service names and invalid dates are flagged and excluded. Issues with valid dates use `scope: "dated"` and follow the selected dates. Missing or impossible dates use `scope: "global"` and remain visible across date ranges, including when no dated rows survive. Both scopes respect service and search filters. Missing region and invalid counts generate warnings. Counts must be nonnegative safe integers. Cost and latency must be finite and nonnegative. Unusable metrics become null. Distinct rows sharing service, region and day, errors exceeding requests, and request counts above three times the service's upper median with at least seven observations trigger review. Suspicion is evaluated against the entire snapshot before filtering. A row with several reasons counts once in the suspicious category.

## Reading the metrics

- **Requests** sum valid counts. The full snapshot contains 44,817,354 reported requests.
- **Error rate** uses 100 × summed errors / summed requests on comparable rows. Both counts must be valid and errors cannot exceed requests. A zero denominator gives an unavailable rate. Independent count totals still include valid individual counts. The snapshot has 168,255 errors and a weighted rate of 0.38%.
- **Infrastructure cost** sums valid amounts in integer cents and displays USD. The full total is $16,860.28.
- **Latency** uses the highest reported P95 per day across the selection. The table shows the most recent available value in range and its date, taking the higher reading on ties. True fleet or period percentiles require request distributions. Weekly means describe daily P95 observations only.
- **Coverage** is explicit. A dash or chart gap indicates unavailable data. Partial fleet totals include reporting services only. The chart tooltip shows the reporting count. Mini charts follow the same daily series. Isolated observations use point markers and missing values break the line.

## Health and alerts

Edit `thresholds` in `server/src/services/dashboard.ts` to change the review defaults. These are heuristic triage settings. No contractual SLA was supplied.

| Status | Rule |
| --- | --- |
| Insufficient Data | Missing range error rate or latest valid P95 |
| Critical | Error rate ≥ 1% or latest P95 ≥ 1,000 ms |
| Warning | Error rate ≥ 0.5% or latest P95 ≥ 400 ms |
| Healthy | Both metrics below warning thresholds |

The first matching rule wins. Comparisons use unrounded values. For a selection of at least 14 days, compare the last seven calendar days against the preceding seven. Each window needs at least five usable days per metric. Flag mean daily P95 growth of at least 25% and 50 ms together, or an error rate increase of at least 0.25 percentage points. Sustained latency requires a full seven-calendar-day window with at least five days meeting the warning threshold. A shorter selection produces no weekly alerts. The insights panel shows a comparison only when at least one service has enough observations for the same metric in both weeks.

## Limitations and next steps

Plan a maintenance upgrade from the unsupported ESLint 9 release after verifying compatibility with TypeScript ESLint and the project configuration. The current dependency versions remain locked.

This is a small static snapshot. In-memory scans, a full records response and inferred calendar bounds suit this size. A missing service outside the observed catalog or a gap beyond the snapshot cannot be detected. Service-specific baselines would improve alert precision for naturally slower workloads such as reports. An upstream source identifier would also help reconcile ambiguous records without guessing their attribution.
