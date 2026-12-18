export const normalize = (s: unknown) =>
  typeof s === "string" ? s.trim().toLowerCase() : "";
export const validDate = (s: string) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export function calendar(start: string, end: string) {
  const days: string[] = [];
  for (let time = Date.parse(start); time <= Date.parse(end); time += 86400000)
    days.push(new Date(time).toISOString().slice(0, 10));
  return days;
}
