import { test, expect, beforeAll, afterAll } from "vitest";
import { once } from "node:events";
import { app } from "../routes.js";
const server = app.listen(0, "127.0.0.1");
let base: string;
beforeAll(async () => {
  if (!server.listening) await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("No test port");
  base = "http://127.0.0.1:" + addr.port + "/api/";
});
afterAll(() => {
  server.close();
});
async function read(path: string) {
  const response = await fetch(base + path);
  expect(response.status).toBe(200);
  return (await response.json()).data;
}
test("health and catalog", async () => {
  expect(await read("health")).toEqual({ status: "ok" });
  expect((await read("services")).services).toHaveLength(8);
});
test("source reconciliation", async () => {
  const summary = await read("dashboard/summary");
  expect(summary).toMatchObject({
    requests: 44817354,
    errors: 168255,
    cost: 16860.28,
  });
  expect(summary.rate).toBeCloseTo((168255 / 44817354) * 100, 8);
  expect(summary.daily).toHaveLength(30);
  expect(await read("records")).toHaveLength(240);
  expect((await read("insights")).insights).toContainEqual(
    expect.objectContaining({ service: "search", title: "Latency rising" }),
  );
});
test("filtered records, warnings and summary agree", async () => {
  const q =
    "?service=Payments-API&search=AP-SOUTH&from=2026-10-19&to=2026-10-19";
  expect(await read("records" + q)).toHaveLength(2);
  expect((await read("dashboard/summary" + q)).requests).toBe(683433);
  expect((await read("insights" + q)).issues).toHaveLength(2);
});
test.each([
  "from=2026-10-31&to=2026-10-01",
  "from=2026-02-30",
  "service=nope",
  "search=x&search=y",
  "search=%ZZ",
])("reject %s", async (q) => {
  expect((await fetch(base + "records?" + q)).status).toBe(400);
});

test.each(["records", "dashboard/summary", "insights"])(
  "%s rejects disjoint dates on either side",
  async (path) => {
    for (const query of [
      "to=2026-09-30",
      "from=2026-10-31",
      "from=2026-11-01&to=2026-11-03",
    ]) {
      const response = await fetch(base + path + "?" + query);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/overlap/);
    }
  },
);
test("partial overlap clips to the snapshot and internal gaps remain unknown", async () => {
  const clipped = await read("dashboard/summary?from=2026-09-01&to=2026-10-01");
  expect(clipped.daily.map((d: { date: string }) => d.date)).toEqual([
    "2026-10-01",
  ]);
  const q = "?service=web-gateway&from=2026-10-19&to=2026-10-19";
  expect((await read("dashboard/summary" + q)).requests).toBeNull();
  expect((await read("insights" + q)).issues[0]).toMatchObject({
    scope: "dated",
    kind: "missing",
  });
});
