export interface Usage {
  date: string;
  service: string;
  region: string;
  requests: number | null;
  errors: number | null;
  p95_ms: number | null;
  cost_usd: number | null;
}
export interface Issue {
  scope: "global" | "dated";
  date: string;
  service: string;
  region: string;
  kind: "duplicate" | "cost" | "latency" | "missing" | "suspicious" | "invalid";
  message: string;
}
export type Filters = Partial<
  Record<"service" | "search" | "from" | "to", string>
>;
