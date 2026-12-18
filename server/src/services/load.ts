import { readFileSync } from "node:fs";
import { clean } from "./clean.js";

export function loadDataset(path = "data/service-usage.json") {
  let contents: string;
  try {
    contents = readFileSync(path, "utf8");
  } catch {
    throw new Error(
      `Cannot read ${path}. Check the file and permissions, and start from the project root.`,
    );
  }
  let raw: unknown;
  try {
    raw = JSON.parse(contents);
  } catch {
    throw new Error(
      `Invalid JSON in ${path}. Check the file syntax and UTF-8 encoding.`,
    );
  }
  if (!Array.isArray(raw)) {
    throw new Error(
      `Invalid dataset in ${path}. Expected a JSON array of usage records.`,
    );
  }
  return clean(raw);
}
