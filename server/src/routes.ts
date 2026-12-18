import express from "express";
import { catalog, report } from "./controllers.js";
export const app = express();
app.disable("x-powered-by");
const api = express.Router();
api.use((req, res, next) => {
  try {
    decodeURIComponent(req.originalUrl);
  } catch {
    res.status(400).json({ error: "Malformed URL" });
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.set("Allow", "GET, HEAD").status(405).json({ error: "Read-only API" });
    return;
  }
  next();
});
api.get("/health", (_, res) => {
  res.json({ data: { status: "ok" } });
});
api.get("/services", catalog);
api.get(["/dashboard/summary", "/records", "/insights"], report);
app.use("/api", api);
app.use(express.static("dist/client"));
app.use((_, res) => {
  res.status(404).json({ error: "Not found" });
});
const handleError: express.ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) return _next(err);
  console.error(err);
  res.status(500).json({ error: "Unable to process request" });
};
app.use(handleError);
