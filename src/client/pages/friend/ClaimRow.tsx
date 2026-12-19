import type { Bill, Item } from "../../../shared/types.ts";
import { formatMoney, itemShareCost, totalSharesFor } from "../../../shared/split.ts";
import { unitsLeft } from "../../lib/friend.ts";
import { Icon } from "../../components/icons.tsx";

/** One item: tick it, see who else did, take more shares. */
export function ClaimRow({
  item,
  bill,
  me,
  open,
  setShares,
}: {
  item: Item;
  bill: Bill;
  me: string;
  open: boolean;
  setShares: (itemId: string, n: number) => void;
}) {
  const claims = bill.claims[item.id] ?? {};
  const mine = claims[me] ?? 0;
  const total = totalSharesFor(bill, item.id);
  const others = bill.people.filter((p) => p.id !== me && claims[p.id]);
  const myCost = mine ? itemShareCost(item, total) * mine : 0;
  const left = unitsLeft(bill, item);

  let hint = "";
  if (mine) {
    if (item.qty > 1) hint = `You take ${mine} of ${item.qty}`;
    else if (total > 1) hint = mine > 1 ? `${mine} of ${total} portions` : `Split ${total} ways`;
    else hint = "Shared it? Tap +";
  }

  return (
    <li className={`claim ${mine ? "on" : ""}`}>
      <button className="claim-main" disabled={!open} aria-pressed={mine > 0} onClick={() => setShares(item.id, mine ? 0 : 1)}>
        <span className="check">{mine ? <Icon.Check /> : null}</span>
        <span className="grow">
          <span className="nm">
            {item.qty > 1 && <span className="muted">{item.qty}× </span>}
            {item.name}
          </span>
          {(others.length > 0 || left > 0) && (
            <span className="meta">
              {left > 0 && <span className="tag left">{item.qty > 1 ? `${left} of ${item.qty} left` : "Unclaimed"}</span>}
              {others.map((p) => (
                <span key={p.id} className="tag">
                  {p.name}
                  {claims[p.id] > 1 ? ` ×${claims[p.id]}` : ""}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="price-col">
          {mine > 0 ? (
            <>
              <span className="you">{formatMoney(myCost, bill.currency)}</span>
              {Math.abs(myCost - item.lineTotal) >= 0.5 && (
                <span className="line">of {formatMoney(item.lineTotal, bill.currency)}</span>
              )}
            </>
          ) : (
            <span style={{ fontSize: 15, fontWeight: 500 }}>{formatMoney(item.lineTotal, bill.currency)}</span>
          )}
        </span>
      </button>
      {mine > 0 && open && (
        <div className="stepper">
          <span className="hint">{hint}</span>
          <button aria-label={`Less ${item.name}`} onClick={() => setShares(item.id, mine - 1)}>
            −
          </button>
          <span className="n" aria-live="polite">
            {mine}
          </span>
          <button aria-label={`More ${item.name}`} onClick={() => setShares(item.id, mine + 1)}>
            +
          </button>
        </div>
      )}
    </li>
  );
}
