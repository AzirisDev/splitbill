import type { Bill, Item } from "../../shared/types.ts";
import { totalSharesFor } from "../../shared/split.ts";

const meKey = (id: string) => `splitbill:${id}:me`;
export function loadMe(id: string): string | null {
  try {
    return localStorage.getItem(meKey(id));
  } catch {
    return null;
  }
}
export function saveMe(id: string, personId: string | null) {
  try {
    if (personId) localStorage.setItem(meKey(id), personId);
    else localStorage.removeItem(meKey(id));
  } catch {
    /* private mode */
  }
}

/** Units of an item nobody has taken yet (for qty 1: 1 if nobody ticked it). */
export function unitsLeft(bill: Bill, item: Item): number {
  return Math.max(0, item.qty - totalSharesFor(bill, item.id));
}
