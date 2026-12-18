import { useEffect, useState } from "react";
import type { dashboard } from "../../server/src/services/dashboard.js";
export type Report = ReturnType<typeof dashboard>;
export type Catalog = { from: string; to: string; services: string[] };
export const base = import.meta.env.VITE_API_BASE_URL || "/api";
export async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(base + path, { signal, cache: "no-store" });
  if (!response.ok) throw Error("API unavailable");
  return (await response.json()).data;
}
export function useReport(query: string, revision: number, enabled: boolean) {
  const [state, set] = useState<{
    data?: Omit<Report, "rows">;
    error?: boolean;
    time?: string;
  }>({});
  useEffect(() => {
    set({});
    if (!enabled) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const timer = setTimeout(
      () =>
        Promise.all([
          get<Report["summary"]>("/dashboard/summary?" + query, signal),
          get<Pick<Report, "issues" | "insights">>(
            "/insights?" + query,
            signal,
          ),
        ])
          .then(([summary, other]) => {
            if (!signal.aborted)
              set({
                data: { summary, ...other },
                time: new Date().toLocaleTimeString(),
              });
          })
          .catch(() => {
            if (!signal.aborted) set({ error: true });
          }),
      160,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, revision, enabled]);
  return state;
}
