import type { ParsedReceipt } from "../../shared/types.ts";

const PROMPT = `You are reading a photo of a restaurant/cafe receipt (often in Russian or Kazakh, currency usually tenge ₸ / KZT).
Extract every ordered line item.

Rules:
- Keep item names exactly as printed (original language, fix only obvious OCR noise).
- qty = number of units on that line (default 1).
- lineTotal = the price of the whole line as printed (qty × unit price), not the unit price.
- All numbers are plain numbers: no currency symbols, no thousands separators. "12 500,00" -> 12500.
- serviceCharge = service fee ("обслуживание", "сервис", "қызмет көрсету", "service"), 0 if none.
- tip = tip/чаевые if printed, 0 if none.
- Discounts: subtract them from the affected line, or if global, add a line item with a negative lineTotal.
- Do NOT include subtotal, VAT/НДС (it is already inside prices), total, payment or change lines as items.
- total = the final amount to pay printed on the receipt.
- currency = ISO 4217 code (KZT if tenge or unclear).
- uncertain = true for a line where you had to guess any part of the name, quantity or price
  (blurry, cut off, crumpled, handwritten). Leave it false when the line is clearly readable.`;

// Gemini structured output schema (OpenAPI subset).
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    merchant: { type: "STRING" },
    currency: { type: "STRING" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          qty: { type: "NUMBER" },
          lineTotal: { type: "NUMBER" },
          uncertain: { type: "BOOLEAN" },
        },
        required: ["name", "qty", "lineTotal", "uncertain"],
        propertyOrdering: ["name", "qty", "lineTotal", "uncertain"],
      },
    },
    serviceCharge: { type: "NUMBER" },
    tip: { type: "NUMBER" },
    total: { type: "NUMBER" },
  },
  required: ["merchant", "currency", "items", "serviceCharge", "tip", "total"],
  propertyOrdering: ["merchant", "currency", "items", "serviceCharge", "tip", "total"],
};

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const RETRYABLE = new Set([429, 500, 502, 503, 504, 520, 522, 524]);
const ATTEMPT_TIMEOUT_MS = 40_000;

/**
 * Receipt reading needs no reasoning, and thinking makes responses slow (and time out
 * when the free tier is busy). 2.5 models use thinkingBudget, 3.x use thinkingLevel.
 */
function thinkingConfig(model: string): Record<string, unknown> | undefined {
  if (model.startsWith("gemini-2.5")) return { thinkingBudget: 0 };
  if (model.startsWith("gemini-3")) return { thinkingLevel: "low" };
  return undefined;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * `models` may be a comma-separated list, e.g. "gemini-3.5-flash,gemini-2.5-flash".
 * Each model is tried up to 3 times with backoff on overload/rate-limit errors,
 * then the next model is tried. Free-tier capacity is per model, so a fallback
 * usually succeeds when the first one is "experiencing high demand".
 */
export async function parseReceipt(image: ArrayBuffer, mimeType: string, apiKey: string, models: string): Promise<ParsedReceipt> {
  const list = models
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const imageData = toBase64(new Uint8Array(image));
  const makeBody = (thinking: Record<string, unknown> | undefined) =>
    JSON.stringify({
      contents: [
        {
          parts: [{ inline_data: { mime_type: mimeType, data: imageData } }, { text: PROMPT }],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        ...(thinking ? { thinkingConfig: thinking } : {}),
      },
    });

  let lastError = "no model configured";
  for (const model of list) {
    let thinking = thinkingConfig(model);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) await sleep(1000 * 2 ** (attempt - 1) + Math.random() * 300); // ~1s, ~2s
      let res: Response;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
          body: makeBody(thinking),
          signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        });
      } catch (e) {
        // Our own timeout: a slow model rarely gets faster on retry, go to the next one.
        lastError = `${model} timed out after ${ATTEMPT_TIMEOUT_MS / 1000}s`;
        console.warn(lastError, e);
        break;
      }
      if (res.ok) {
        console.log(`receipt parsed by ${model} (attempt ${attempt + 1})`);
        return normalize(await res.json());
      }
      const text = (await res.text()).slice(0, 300);
      lastError = `${model} ${res.status}: ${text}`;
      console.warn(lastError);
      if (res.status === 400 && thinking && /thinking/i.test(text)) {
        thinking = undefined; // model doesn't accept this thinking setting; retry without it
        attempt--;
        continue;
      }
      if (res.status === 404) break; // unknown model name -> next model
      if (res.status === 524) break; // gateway timeout -> next model
      if (!RETRYABLE.has(res.status)) throw new Error(`Gemini ${lastError}`);
    }
  }
  throw new Error(`Gemini is busy right now, try again in a minute. (${lastError})`);
}

function normalize(data: { candidates?: { content?: { parts?: { text?: string }[] } }[] }): ParsedReceipt {
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new Error("Gemini returned no content");

  const raw = JSON.parse(text) as ParsedReceipt;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
  return {
    merchant: String(raw.merchant ?? "").trim(),
    currency: /^[A-Z]{3}$/.test(raw.currency ?? "") ? raw.currency : "KZT",
    items: (raw.items ?? [])
      .filter((i) => i && String(i.name ?? "").trim())
      .map((i) => ({
        name: String(i.name).trim(),
        qty: Math.max(1, Math.round(num(i.qty)) || 1),
        lineTotal: num(i.lineTotal),
        uncertain: i.uncertain === true,
      })),
    serviceCharge: num(raw.serviceCharge),
    tip: num(raw.tip),
    total: num(raw.total),
  };
}
