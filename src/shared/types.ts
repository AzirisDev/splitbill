export type BillStatus = "draft" | "open" | "locked";

export interface Item {
  id: string;
  name: string;
  /** Units on the receipt line (e.g. 4 × beer). Shares beyond qty split the line further. */
  qty: number;
  /** Price of the whole line, as printed on the receipt. */
  lineTotal: number;
  /** Gemini wasn't sure it read this line right; cleared when the host edits or confirms it. */
  uncertain?: boolean;
}

export interface Person {
  id: string;
  name: string;
  paid: boolean;
  /** A friend's phone has picked this name (the device token itself is never sent to clients). */
  claimed?: boolean;
  /** Friend pressed "I'm done" (or the host marked them done). */
  done?: boolean;
}

export interface Bill {
  id: string;
  title: string;
  currency: string;
  status: BillStatus;
  createdAt: number;
  hasPhoto: boolean;
  items: Item[];
  people: Person[];
  /** itemId -> personId -> shares (integer >= 1) */
  claims: Record<string, Record<string, number>>;
  serviceCharge: number;
  tip: number;
  /** Total printed on the receipt, used only to warn about parse errors. */
  receiptTotal: number | null;
  /** Person who paid the restaurant; absorbs rounding. */
  payerId: string | null;
}

/** Shape Gemini is asked to return. */
export interface ParsedReceipt {
  merchant: string;
  currency: string;
  items: { name: string; qty: number; lineTotal: number; uncertain?: boolean }[];
  serviceCharge: number;
  tip: number;
  total: number;
}

// ---- WebSocket protocol ----
// The DO always broadcasts the full state after any change. A bill is a few KB,
// so this keeps clients trivially consistent.

// `token` is a random per-device secret kept in localStorage. The first device to pick
// a name owns it; only that device can tick for that person until it releases the name
// or the host resets it.
export type ClientMessage =
  | { type: "pick"; personId: string; token: string }
  | { type: "release"; personId: string; token: string }
  /** Friend isn't on the list: adds themselves and gets linked to this phone. */
  | { type: "join"; name: string; token: string }
  | { type: "done"; personId: string; token: string; done: boolean }
  | {
      type: "claim";
      itemId: string;
      personId: string;
      /** 0 removes the claim */
      shares: number;
      token: string;
    };

export type ServerMessage =
  | { type: "state"; bill: Bill }
  | { type: "pickResult"; personId: string; ok: boolean; message?: string }
  | { type: "error"; message: string };

// ---- Host operations (REST, behind Cloudflare Access) ----

export type HostOp =
  | { type: "setTitle"; title: string }
  | { type: "setCurrency"; currency: string }
  | { type: "addItem"; name: string; qty: number; lineTotal: number }
  | { type: "updateItem"; itemId: string; name?: string; qty?: number; lineTotal?: number }
  | { type: "removeItem"; itemId: string }
  | { type: "addPerson"; name: string }
  | { type: "renamePerson"; personId: string; name: string }
  | { type: "removePerson"; personId: string }
  | { type: "resetPerson"; personId: string }
  | { type: "setDone"; personId: string; done: boolean }
  | { type: "confirmItem"; itemId: string }
  | { type: "setPayer"; personId: string | null }
  | { type: "setPaid"; personId: string; paid: boolean }
  | { type: "setCharges"; serviceCharge?: number; tip?: number }
  | { type: "setStatus"; status: BillStatus }
  | { type: "claim"; itemId: string; personId: string; shares: number };

export interface BillListEntry {
  id: string;
  title: string;
  createdAt: number;
  status?: BillStatus;
  total?: number;
  /** Money other people still owe the payer. */
  toCollect?: number;
  currency?: string;
  peopleCount?: number;
}
