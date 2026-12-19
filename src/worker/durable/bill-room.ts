import { DurableObject } from "cloudflare:workers";
import type { Bill, ClientMessage, HostOp, ParsedReceipt, ServerMessage } from "../../shared/types.ts";
import type { Env } from "../env.ts";
import { applyClientMessage, applyHostOp, createBill, type BillState } from "./bill-ops.ts";

const BILL_KEY = "bill";
const TOKENS_KEY = "tokens";

/**
 * One instance per bill: stores the bill and keeps a WebSocket open to everyone
 * viewing it. Uses the Hibernation API, so an idle bill costs nothing.
 *
 * A Durable Object handles one event at a time, so two friends ticking at the same
 * moment can't race. All rules live in bill-ops.ts; this class only loads, saves
 * and broadcasts.
 */
export class BillRoom extends DurableObject<Env> {
  private state: BillState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const bill = await ctx.storage.get<Bill>(BILL_KEY);
      if (bill) this.state = { bill, tokens: (await ctx.storage.get<Record<string, string>>(TOKENS_KEY)) ?? {} };
    });
  }

  // ---------- RPC methods called by the Worker ----------

  async create(id: string, parsed: ParsedReceipt, hasPhoto: boolean, fallbackCurrency: string): Promise<Bill> {
    if (this.state) throw new Error("Bill already exists");
    this.state = { bill: createBill(id, parsed, hasPhoto, fallbackCurrency), tokens: {} };
    await this.save();
    return this.state.bill;
  }

  async getBill(): Promise<Bill | null> {
    return this.state?.bill ?? null;
  }

  async hostOp(op: HostOp): Promise<Bill> {
    if (!this.state) throw new Error("Bill not found");
    applyHostOp(this.state, op);
    await this.save();
    this.broadcast({ type: "state", bill: this.state.bill });
    return this.state.bill;
  }

  // ---------- WebSocket (friends) ----------

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected WebSocket", { status: 426 });
    if (!this.state) return new Response("Bill not found", { status: 404 });

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    this.send(server, { type: "state", bill: this.state.bill });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (!this.state || typeof raw !== "string" || raw.length > 4096) return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    const result = applyClientMessage(this.state, msg);
    if (result.changed) {
      await this.save();
      this.broadcast({ type: "state", bill: this.state.bill });
    }
    if (result.reply) this.send(ws, result.reply);
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code, "closing");
    } catch {
      /* already closed */
    }
  }

  // ---------- helpers ----------

  private async save() {
    if (this.state) await this.ctx.storage.put({ [BILL_KEY]: this.state.bill, [TOKENS_KEY]: this.state.tokens });
  }

  private send(ws: WebSocket, msg: ServerMessage) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      /* socket gone */
    }
  }

  private broadcast(msg: ServerMessage) {
    const data = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(data);
      } catch {
        /* socket gone */
      }
    }
  }
}
