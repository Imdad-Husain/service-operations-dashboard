export function hasIsolatedPoint(values: (number | null)[]) {
  return values.some(
    (value, i) =>
      value !== null && values[i - 1] == null && values[i + 1] == null,
  );
}

export function insightWindow(days: number, comparisonAvailable: boolean) {
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} selected`;
  return comparisonAvailable
    ? "Last 7 days · changes vs previous 7"
    : "Last 7 days";
}

export function format(value: number | null, key: string) {
  if (value === null) return "—";
  if (key === "rate") return value.toFixed(2) + "%";
  if (key === "cost")
    return value.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
    });
  return value.toLocaleString("en-US") + (key === "latency" ? " ms" : "");
}
export const dateLabel = (date: string) =>
  new Date(date + "T00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
