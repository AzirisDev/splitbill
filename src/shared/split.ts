import type { Bill, Item } from "./types.ts";

export interface PersonTotal {
  personId: string;
  /** Food/drink share before service & tip */
  subtotal: number;
  /** Proportional share of service charge + tip */
  extras: number;
  /** Exact amount owed */
  exact: number;
  /** Rounded amount to actually pay (payer absorbs the rounding difference) */
  rounded: number;
}

export interface SplitResult {
  people: PersonTotal[];
  itemsSubtotal: number;
  claimedSubtotal: number;
  /** Item money nobody has claimed yet */
  unclaimed: number;
  /** items + service + tip */
  computedTotal: number;
  /** computedTotal - receiptTotal; null if receipt total unknown */
  receiptMismatch: number | null;
}

/**
 * How an item's cost is divided:
 *   denominator = max(item.qty, totalShares)
 *   each share pays lineTotal / denominator
 *
 * - Pizza (qty 1), 3 people tick it        -> 3 shares, each pays 1/3
 * - Pizza (qty 1), Dana 2 shares, Arman 1  -> 2/3 and 1/3
 * - 4 × beer, 3 people take 1 each         -> each pays 1/4, 1/4 stays unclaimed
 */
export function itemShareCost(item: Item, totalShares: number): number {
  const denom = Math.max(item.qty, totalShares, 1);
  return item.lineTotal / denom;
}

export function totalSharesFor(bill: Bill, itemId: string): number {
  const c = bill.claims[itemId];
  if (!c) return 0;
  let s = 0;
  for (const v of Object.values(c)) s += v;
  return s;
}

/** Smallest currency unit to round to (1 for KZT, 0.01 for USD, …). */
export function roundingUnit(currency: string): number {
  try {
    const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
    // Tenge technically has 2 decimals in ISO 4217, but nobody pays tiyn.
    if (currency === "KZT" || currency === "RUB" || currency === "UZS") return 1;
    return Math.pow(10, -digits);
  } catch {
    return 0.01;
  }
}

function roundTo(x: number, unit: number): number {
  return Math.round(x / unit) * unit;
}

export function computeSplit(bill: Bill): SplitResult {
  const unit = roundingUnit(bill.currency);
  const subtotals = new Map<string, number>(bill.people.map((p) => [p.id, 0]));

  let itemsSubtotal = 0;
  let claimedSubtotal = 0;

  for (const item of bill.items) {
    itemsSubtotal += item.lineTotal;
    const claims = bill.claims[item.id] ?? {};
    const total = totalSharesFor(bill, item.id);
    if (total === 0) continue;
    const perShare = itemShareCost(item, total);
    for (const [personId, shares] of Object.entries(claims)) {
      if (!subtotals.has(personId)) continue; // stale claim of removed person
      const amt = perShare * shares;
      subtotals.set(personId, subtotals.get(personId)! + amt);
      claimedSubtotal += amt;
    }
  }

  const extrasTotal = bill.serviceCharge + bill.tip;

  const people: PersonTotal[] = bill.people.map((p) => {
    const subtotal = subtotals.get(p.id) ?? 0;
    // Service charge + tip split in proportion to what each person ate.
    const extras = itemsSubtotal > 0 ? (extrasTotal * subtotal) / itemsSubtotal : 0;
    const exact = subtotal + extras;
    return { personId: p.id, subtotal, extras, exact, rounded: roundTo(exact, unit) };
  });

  // Payer absorbs rounding so the rounded amounts add up to the rounded claimed total.
  const payer = people.find((p) => p.personId === bill.payerId);
  if (payer) {
    const exactSum = people.reduce((s, p) => s + p.exact, 0);
    const othersRounded = people.filter((p) => p !== payer).reduce((s, p) => s + p.rounded, 0);
    payer.rounded = roundTo(roundTo(exactSum, unit) - othersRounded, unit);
  }

  const computedTotal = itemsSubtotal + extrasTotal;
  return {
    people,
    itemsSubtotal,
    claimedSubtotal,
    unclaimed: Math.max(0, itemsSubtotal - claimedSubtotal),
    computedTotal,
    receiptMismatch: bill.receiptTotal == null ? null : computedTotal - bill.receiptTotal,
  };
}

export function formatMoney(amount: number, currency: string): string {
  const unit = roundingUnit(currency);
  const fraction = unit >= 1 ? 0 : 2;
  try {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol", // ₸, not "KZT"
      minimumFractionDigits: fraction,
      maximumFractionDigits: fraction,
    }).format(amount);
  } catch {
    return `${amount.toFixed(fraction)} ${currency}`;
  }
}
