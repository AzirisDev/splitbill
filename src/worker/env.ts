import type { BillRoom } from "./durable/bill-room.ts";

export interface Env {
  // bindings (wrangler.jsonc)
  BILL_ROOM: DurableObjectNamespace<BillRoom>;
  RECEIPTS: R2Bucket;
  ASSETS: Fetcher;

  // vars (wrangler.jsonc)
  GEMINI_MODEL: string;
  DEFAULT_CURRENCY: string;

  // secrets (`wrangler secret put`, or .dev.vars locally)
  GEMINI_API_KEY: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  /** Local dev only. Ignored unless the request is for localhost. */
  DEV_BYPASS_AUTH?: string;
}

export type AppEnv = { Bindings: Env };
