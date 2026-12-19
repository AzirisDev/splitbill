import { Hono } from "hono";
import type { AppEnv } from "../env.ts";
import { isBillId } from "../lib/bill-id.ts";
import { receiptKey } from "../lib/receipts.ts";

/** Routes friends use. Anyone with a bill link can reach these. */
export const publicRoutes = new Hono<AppEnv>();

publicRoutes.get("/bills/:id", async (c) => {
  const id = c.req.param("id");
  if (!isBillId(id)) return c.json({ error: "Not found" }, 404);
  const bill = await c.env.BILL_ROOM.getByName(id).getBill();
  if (!bill) return c.json({ error: "Not found" }, 404);
  return c.json(bill);
});

publicRoutes.get("/bills/:id/ws", async (c) => {
  const id = c.req.param("id");
  if (!isBillId(id)) return c.text("Not found", 404);
  if (c.req.header("Upgrade") !== "websocket") return c.text("Expected WebSocket", 426);
  return c.env.BILL_ROOM.getByName(id).fetch(c.req.raw);
});

publicRoutes.get("/bills/:id/photo", async (c) => {
  const id = c.req.param("id");
  if (!isBillId(id)) return c.text("Not found", 404);
  const obj = await c.env.RECEIPTS.get(receiptKey(id));
  if (!obj || obj.size === 0) return c.text("Not found", 404);
  return new Response(obj.body, {
    headers: {
      "content-type": obj.httpMetadata?.contentType ?? "image/jpeg",
      "cache-control": "private, max-age=3600",
    },
  });
});
