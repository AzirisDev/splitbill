import { Hono } from "hono";
import type { AppEnv } from "./env.ts";
import { publicRoutes } from "./routes/public.ts";
import { hostRoutes } from "./routes/host.ts";

export { BillRoom } from "./durable/bill-room.ts";

/**
 * Worker entry. Only /api/* reaches this code (see `run_worker_first` in
 * wrangler.jsonc); everything else is served as the React app.
 */
const app = new Hono<AppEnv>().basePath("/api");

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message || "Internal error" }, 500);
});

app.route("/", publicRoutes);
app.route("/host", hostRoutes);
app.all("*", (c) => c.json({ error: "Not found" }, 404));

export default app;
