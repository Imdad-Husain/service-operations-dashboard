import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  RefreshCw,
  CalendarDays,
  Search,
  RotateCcw,
} from "lucide-react";
import { get, useReport, type Catalog } from "./api.js";
import { DataQuality, Details } from "./components/Details.js";
import { Performance } from "./components/Performance.js";
import { dateLabel } from "./format.js";
import { PeriodPicker, ServicePicker } from "./components/Filters.js";
import "./style.css";
function Dashboard() {
  const [catalog, setCatalog] = useState<Catalog>(),
    [failed, fail] = useState(false),
    [revision, refresh] = useState(0);
  const [service, select] = useState(""),
    [search, find] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fail(false);
    get<Catalog>("/services", controller.signal)
      .then(setCatalog)
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [revision]);
  const from = start || catalog?.from || "",
    to = end || catalog?.to || "";
  const invalid =
    from > to || from < (catalog?.from ?? "") || to > (catalog?.to ?? "");
  const query = new URLSearchParams({
    ...(from && { from }),
    ...(to && { to }),
    ...(service && { service }),
    ...(search.trim() && { search: search.trim() }),
  }).toString();
  const { data, error, time } = useReport(
    query,
    revision,
    !!catalog && !invalid,
  );
  const [chart, setChart] = useState(0);
  const missing = data?.issues.filter((i) => i.kind === "missing").length ?? 0;
  return (
    <>
      <header className="bg-[#101f39] text-white">
        <div className="wrap flex items-center justify-between py-6 gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <span className="bg-blue-600 p-3 rounded-xl">
              <Activity size={26} />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl tracking-tight font-semibold">
                Service Operations Dashboard
              </h1>
              <div className="text-slate-300 mt-1">
                Monitor service health, usage and infrastructure costs.
              </div>
            </div>
          </div>
          <div className="flex gap-4 items-center">
            <div>
              {catalog?.from && (
                <div className="flex items-center gap-2">
                  <CalendarDays size={15} />
                  {dateLabel(catalog.from)} – {dateLabel(catalog.to)},{" "}
                  {catalog.to.slice(0, 4)}
                </div>
              )}
              <div className="text-xs text-slate-300 mt-1">
                {failed || error
                  ? "Refresh failed"
                  : invalid
                    ? "Check filters"
                    : catalog && !catalog.from
                      ? "No dated records"
                      : time
                        ? "Refreshed " + time
                        : "Loading data…"}
              </div>
            </div>
            <button
              aria-label="Refresh data"
              onClick={() => refresh((n) => n + 1)}
              className="p-2.5 rounded-lg border border-slate-600 hover:bg-slate-700"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap grid gap-5 py-6">
        <section className="panel flex items-center flex-wrap gap-3 p-4">
          <ServicePicker
            services={catalog?.services ?? []}
            value={service}
            onChange={select}
          />
          {catalog?.from && (
            <PeriodPicker
              catalog={catalog}
              from={from}
              to={to}
              onChange={(a, b) => {
                setStart(a);
                setEnd(b);
              }}
            />
          )}
          <label className="grow">
            <Search size={17} />
            <input
              type="search"
              aria-label="Search service or region"
              maxLength={120}
              placeholder="Search service or region"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <button
            className="flex gap-2 items-center text-blue-700 font-medium px-2"
            onClick={() => {
              select("");
              find("");
              setStart("");
              setEnd("");
            }}
          >
            <RotateCcw size={15} />
            Clear filters
          </button>
        </section>
        {failed || error ? (
          <p role="alert">
            Could not load data. Check the API and use Refresh to retry.
          </p>
        ) : invalid ? (
          <p role="alert">Choose a valid date range within the dataset.</p>
        ) : !data ? (
          <p role="status">Loading dashboard…</p>
        ) : !catalog?.from ? (
          <p>
            {data.issues.length
              ? "No usable dated records."
              : "Dataset is empty."}
          </p>
        ) : !data.summary.services.length ? (
          <p>No matching services. Try clearing your filters.</p>
        ) : (
          <>
            {missing > 0 && (
              <div className="text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
                Partial coverage · {missing} missing service{" "}
                {missing === 1 ? "day" : "days"}. Totals reflect reported
                traffic only.{" "}
                <a className="underline" href="#quality">
                  Review data quality
                </a>
              </div>
            )}
            <Performance {...data} index={chart} choose={setChart} />
            <Details summary={data.summary} />
          </>
        )}
        {!failed &&
          !error &&
          !invalid &&
          data &&
          (data.summary.services.length > 0 || data.issues.length > 0) && (
            <DataQuality issues={data.issues} />
          )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Dashboard />);
