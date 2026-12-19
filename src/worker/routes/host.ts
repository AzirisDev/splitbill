import { Hono } from "hono";
import type { AppEnv } from "../env.ts";
import type { BillListEntry, HostOp } from "../../shared/types.ts";
import { computeSplit } from "../../shared/split.ts";
import { requireHost } from "../middleware/access.ts";
import { sameOrigin } from "../middleware/origin.ts";
import { parseReceipt } from "../services/gemini.ts";
import { isBillId, newBillId } from "../lib/bill-id.ts";
import { RECEIPT_PREFIX, receiptKey, type ReceiptMeta } from "../lib/receipts.ts";

const MAX_UPLOAD = 8 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const HISTORY_SIZE = 20;

/** Routes only the host uses. Protected by Cloudflare Access + JWT check + Origin check. */
export const hostRoutes = new Hono<AppEnv>();
hostRoutes.use("*", requireHost, sameOrigin);

hostRoutes.get("/me", (c) => c.json({ ok: true }));

/** Upload a receipt photo -> Gemini -> new draft bill. */
hostRoutes.post("/bills", async (c) => {
  const file = (await c.req.formData()).get("photo");
  if (!(file instanceof File)) return c.json({ error: "photo is required" }, 400);
  if (file.size > MAX_UPLOAD) return c.json({ error: "Photo too large (max 8 MB)" }, 413);
  const type = file.type || "image/jpeg";
  if (!ALLOWED_TYPES.includes(type)) return c.json({ error: `Unsupported type ${type}` }, 415);

  const bytes = await file.arrayBuffer();
  const parsed = await parseReceipt(bytes, type, c.env.GEMINI_API_KEY, c.env.GEMINI_MODEL);

  const id = newBillId();
  const meta: ReceiptMeta = { title: parsed.merchant || "Bill", createdAt: String(Date.now()) };
  await c.env.RECEIPTS.put(receiptKey(id), bytes, { httpMetadata: { contentType: type }, customMetadata: meta });
  const bill = await c.env.BILL_ROOM.getByName(id).create(id, parsed, true, c.env.DEFAULT_CURRENCY);
  return c.json(bill, 201);
});

/** Start an empty bill without a photo (manual entry). */
hostRoutes.post("/bills/manual", async (c) => {
  const id = newBillId();
  const empty = { merchant: "Bill", currency: c.env.DEFAULT_CURRENCY, items: [], serviceCharge: 0, tip: 0, total: 0 };
  const bill = await c.env.BILL_ROOM.getByName(id).create(id, empty, false, c.env.DEFAULT_CURRENCY);
  const meta: ReceiptMeta = { title: "Bill", createdAt: String(Date.now()), empty: "1" };
  await c.env.RECEIPTS.put(receiptKey(id), new Uint8Array(0), { customMetadata: meta });
  return c.json(bill, 201);
});

/** Bill history: newest first, enriched with live money figures from each bill. */
hostRoutes.get("/bills", async (c) => {
  const all: BillListEntry[] = [];
  let cursor: string | undefined;
  do {
    const page = await c.env.RECEIPTS.list({ prefix: RECEIPT_PREFIX, include: ["customMetadata"], cursor });
    for (const o of page.objects) {
      all.push({
        id: o.key.slice(RECEIPT_PREFIX.length),
        title: o.customMetadata?.title ?? "Bill",
        createdAt: Number(o.customMetadata?.createdAt ?? o.uploaded.getTime()),
      });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const recent = all.sort((a, b) => b.createdAt - a.createdAt).slice(0, HISTORY_SIZE);
  await Promise.all(
    recent.map(async (entry) => {
      const bill = await c.env.BILL_ROOM.getByName(entry.id)
        .getBill()
        .catch(() => null);
      if (!bill) return;
      const split = computeSplit(bill);
      Object.assign(entry, {
        title: bill.title,
        status: bill.status,
        total: split.computedTotal,
        currency: bill.currency,
        peopleCount: bill.people.length,
        toCollect: split.people
          .filter((t) => t.personId !== bill.payerId && !bill.people.find((p) => p.id === t.personId)?.paid)
          .reduce((sum, t) => sum + t.rounded, 0),
      });
    }),
  );
  return c.json(recent);
});

hostRoutes.post("/bills/:id/ops", async (c) => {
  const id = c.req.param("id");
  if (!isBillId(id)) return c.json({ error: "Not found" }, 404);
  const op = (await c.req.json()) as HostOp;
  const bill = await c.env.BILL_ROOM.getByName(id).hostOp(op);

  // Keep the history title in sync (R2 metadata can only change by rewriting the object).
  if (op.type === "setTitle") {
    const obj = await c.env.RECEIPTS.get(receiptKey(id));
    if (obj) {
      await c.env.RECEIPTS.put(receiptKey(id), obj.body, {
        httpMetadata: obj.httpMetadata,
        customMetadata: { ...obj.customMetadata, title: bill.title },
      });
    }
  }
  return c.json(bill);
});
