import { test, expect } from "vitest";
import {
  format,
  dateLabel,
  hasIsolatedPoint,
  insightWindow,
} from "./format.js";
test("display distinguishes missing values, zero and percent units", () => {
  expect(format(null, "rate")).toBe("—");
  expect(format(0, "cost")).toBe("$0.00");
  expect(format(0.3754, "rate")).toBe("0.38%");
  expect(dateLabel("2026-10-01")).toBe("Oct 1");
});
test("isolated observations require dots, gaps remain null", () => {
  for (const values of [
    [null, 12],
    [0, null],
    [null, 100, null],
    [42],
    [10, 11, null, 12],
  ])
    expect(hasIsolatedPoint(values)).toBe(true);
  expect(hasIsolatedPoint([null, null])).toBe(false);
  expect(hasIsolatedPoint([42, 45, null, 55, 57])).toBe(false);
});
test("insight heading reflects available comparisons", () => {
  expect(insightWindow(1, false)).toBe("1 day selected");
  expect(insightWindow(5, false)).toBe("5 days selected");
  expect(insightWindow(7, false)).toBe("Last 7 days");
  expect(insightWindow(14, false)).toBe("Last 7 days");
  expect(insightWindow(14, true)).toContain("previous 7");
});
