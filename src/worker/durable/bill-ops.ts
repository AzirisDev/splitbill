/**
 * Pure bill state transitions. No storage, no sockets: the Durable Object in
 * bill-room.ts loads a BillState, calls these, then saves and broadcasts.
 * Keeping them pure makes every rule here unit-testable (see test/bill-ops.test.ts).
 */
import type { Bill, ClientMessage, HostOp, ParsedReceipt, ServerMessage } from "../../shared/types.ts";
import { computeSplit } from "../../shared/split.ts";

export const MAX_SHARES = 99;
export const MAX_PEOPLE = 30;
export const TAKEN = "This name is already taken on another phone. Ask the host to reset it.";

export interface BillState {
  bill: Bill;
  /** personId -> device token. Never sent to clients; only `person.claimed` is. */
  tokens: Record<string, string>;
}

export interface ClientResult {
  /** State changed: save it and broadcast it to everyone. */
  changed: boolean;
  /** Message for the sender only, sent after the broadcast. */
  reply?: ServerMessage;
}

export const newId = () => crypto.randomUUID().slice(0, 8);
const cleanName = (s: unknown) =>
  String(s ?? "")
    .trim()
    .slice(0, 80);
const cleanNum = (x: unknown) => {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
};
const cleanQty = (x: unknown) => Math.max(1, Math.floor(cleanNum(x)) || 1);

// ---------------- creation ----------------

export function createBill(id: string, parsed: ParsedReceipt, hasPhoto: boolean, fallbackCurrency: string): Bill {
  return {
    id,
    title: parsed.merchant || "Bill",
    currency: parsed.currency || fallbackCurrency,
    status: "draft",
    createdAt: Date.now(),
    hasPhoto,
    items: parsed.items.map((i) => ({
      id: newId(),
      name: i.name,
      qty: i.qty,
      lineTotal: i.lineTotal,
      ...(i.uncertain ? { uncertain: true } : {}),
    })),
    people: [],
    claims: {},
    serviceCharge: parsed.serviceCharge,
    tip: parsed.tip,
    receiptTotal: parsed.total || null,
    payerId: null,
  };
}

// ---------------- shared helpers ----------------

function setClaim(b: Bill, itemId: string, personId: string, shares: number) {
  if (!b.items.some((i) => i.id === itemId)) throw new Error("Unknown item");
  if (!b.people.some((p) => p.id === personId)) throw new Error("Unknown person");
  const n = Math.max(0, Math.min(MAX_SHARES, Math.floor(Number(shares) || 0)));
  const claims = (b.claims[itemId] ??= {});
  if (n === 0) delete claims[personId];
  else claims[personId] = n;
  if (Object.keys(claims).length === 0) delete b.claims[itemId];
}

/** Everyone pressed Done and nothing is left unclaimed: close the bill (the host can reopen). */
export function maybeAutoLock(b: Bill) {
  if (b.status !== "open" || b.people.length === 0 || b.items.length === 0) return;
  if (!b.people.every((p) => p.done)) return;
  if (computeSplit(b).unclaimed >= 1) return;
  b.status = "locked";
}

/** One device = one name: binding a name frees any other name this phone held. */
function bindToken(s: BillState, personId: string, token: string) {
  for (const [pid, t] of Object.entries(s.tokens)) {
    if (t === token && pid !== personId) delete s.tokens[pid];
  }
  s.tokens[personId] = token;
}

/** Mirror token ownership into the public `claimed` flag. */
export function syncClaimedFlags(s: BillState) {
  for (const p of s.bill.people) p.claimed = !!s.tokens[p.id];
}

// ---------------- host operations (behind Cloudflare Access) ----------------

export function applyHostOp(s: BillState, op: HostOp) {
  const b = s.bill;
  switch (op.type) {
    case "setTitle":
      b.title = cleanName(op.title) || "Bill";
      break;
    case "setCurrency":
      if (/^[A-Z]{3}$/.test(op.currency)) b.currency = op.currency;
      break;
    case "addItem":
      b.items.push({ id: newId(), name: cleanName(op.name) || "Item", qty: cleanQty(op.qty), lineTotal: cleanNum(op.lineTotal) });
      break;
    case "updateItem": {
      const it = b.items.find((i) => i.id === op.itemId);
      if (!it) throw new Error("Unknown item");
      if (op.name !== undefined) it.name = cleanName(op.name) || it.name;
      if (op.qty !== undefined) it.qty = cleanQty(op.qty);
      if (op.lineTotal !== undefined) it.lineTotal = cleanNum(op.lineTotal);
      delete it.uncertain; // the host looked at it
      break;
    }
    case "confirmItem": {
      const it = b.items.find((i) => i.id === op.itemId);
      if (it) delete it.uncertain;
      break;
    }
    case "removeItem":
      b.items = b.items.filter((i) => i.id !== op.itemId);
      delete b.claims[op.itemId];
      break;
    case "addPerson": {
      const name = cleanName(op.name);
      if (!name) throw new Error("Name required");
      const p = { id: newId(), name, paid: false };
      b.people.push(p);
      if (!b.payerId) b.payerId = p.id; // the first person added is the host, who paid
      break;
    }
    case "renamePerson": {
      const p = b.people.find((x) => x.id === op.personId);
      if (p) p.name = cleanName(op.name) || p.name;
      break;
    }
    case "removePerson":
      b.people = b.people.filter((p) => p.id !== op.personId);
      for (const itemId of Object.keys(b.claims)) {
        delete b.claims[itemId][op.personId];
        if (Object.keys(b.claims[itemId]).length === 0) delete b.claims[itemId];
      }
      if (b.payerId === op.personId) b.payerId = b.people[0]?.id ?? null;
      delete s.tokens[op.personId];
      break;
    case "resetPerson": {
      const p = b.people.find((x) => x.id === op.personId);
      if (p) p.done = false;
      delete s.tokens[op.personId];
      break;
    }
    case "setPayer":
      b.payerId = op.personId && b.people.some((p) => p.id === op.personId) ? op.personId : null;
      break;
    case "setPaid": {
      const p = b.people.find((x) => x.id === op.personId);
      if (p) p.paid = !!op.paid;
      break;
    }
    case "setDone": {
      const p = b.people.find((x) => x.id === op.personId);
      if (p) p.done = !!op.done;
      maybeAutoLock(b);
      break;
    }
    case "setCharges":
      if (op.serviceCharge !== undefined) b.serviceCharge = Math.max(0, cleanNum(op.serviceCharge));
      if (op.tip !== undefined) b.tip = Math.max(0, cleanNum(op.tip));
      break;
    case "setStatus":
      if (["draft", "open", "locked"].includes(op.status)) b.status = op.status;
      break;
    case "claim":
      // The host may tick on someone's behalf, even when the bill is locked.
      setClaim(b, op.itemId, op.personId, op.shares);
      maybeAutoLock(b);
      break;
    default:
      throw new Error("Unknown op");
  }
  syncClaimedFlags(s);
}

// ---------------- friend messages (public WebSocket) ----------------

const nothing: ClientResult = { changed: false };
const error = (message: string): ClientResult => ({ changed: false, reply: { type: "error", message } });

export function applyClientMessage(s: BillState, msg: ClientMessage): ClientResult {
  const b = s.bill;
  const token = typeof msg.token === "string" ? msg.token : "";
  if (token.length < 16 || token.length > 100) return error("Bad device token.");

  if (msg.type === "join") {
    const fail = (message: string): ClientResult => ({
      changed: false,
      reply: { type: "pickResult", personId: "", ok: false, message },
    });
    const name = cleanName(msg.name);
    if (b.status !== "open") return fail("This bill isn't open yet.");
    if (!name) return fail("Type your name.");
    if (b.people.length >= MAX_PEOPLE) return fail("This bill is full.");
    const existing = b.people.find((p) => p.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (existing) return fail(`${existing.name} is already on the list — pick it above.`);
    const person = { id: newId(), name, paid: false };
    b.people.push(person); // never the payer: the host adds themselves first
    bindToken(s, person.id, token);
    syncClaimedFlags(s);
    return { changed: true, reply: { type: "pickResult", personId: person.id, ok: true } };
  }

  const person = b.people.find((p) => p.id === msg.personId);
  if (!person) return error("Unknown person.");
  const owner = s.tokens[person.id];

  switch (msg.type) {
    case "pick":
      if (owner && owner !== token) {
        return { changed: false, reply: { type: "pickResult", personId: person.id, ok: false, message: TAKEN } };
      }
      bindToken(s, person.id, token);
      syncClaimedFlags(s);
      // The broadcast goes first, so the phone already sees `claimed: true` when the result lands.
      return { changed: true, reply: { type: "pickResult", personId: person.id, ok: true } };

    case "release":
      if (owner !== token) return nothing;
      delete s.tokens[person.id];
      syncClaimedFlags(s);
      return { changed: true };

    case "claim":
    case "done":
      if (b.status !== "open") return error("This bill is locked.");
      if (owner !== token) return error(TAKEN);
      try {
        if (msg.type === "claim") setClaim(b, msg.itemId, person.id, msg.shares);
        else person.done = !!msg.done;
      } catch (e) {
        return error((e as Error).message);
      }
      maybeAutoLock(b);
      return { changed: true };

    default:
      return nothing;
  }
}
