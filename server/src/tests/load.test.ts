import { test, expect, afterAll } from "vitest";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadDataset } from "../services/load.js";

const directory = mkdtempSync(join(tmpdir(), "usage-tests-"));
afterAll(() => rmdirSync(directory));
test("missing dataset identifies the expected path", () => {
  expect(() => loadDataset(join(directory, "missing.json"))).toThrow(
    /Cannot read .*missing.json/,
  );
});
test.each([
  ["{", /Invalid JSON/],
  ["{}", /Expected a JSON array/],
  ["null", /Expected a JSON array/],
] as const)("rejects unusable dataset %s", (contents, message) => {
  const path = join(directory, "input.json");
  writeFileSync(path, contents);
  try {
    expect(() => loadDataset(path)).toThrow(message);
  } finally {
    unlinkSync(path);
  }
});
