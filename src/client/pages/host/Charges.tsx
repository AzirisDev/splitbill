import { useMemo } from "react";
import type { Bill } from "../../../shared/types.ts";
import { computeSplit, formatMoney } from "../../../shared/split.ts";
import { toNum } from "../../lib/parse.ts";
import type { OpFn } from "./types.ts";

/** Service charge + tip, and the running totals. */
export function Charges({ bill, op }: { bill: Bill; op: OpFn }) {
  const split = useMemo(() => computeSplit(bill), [bill]);
  const pct = split.itemsSubtotal > 0 ? Math.round((bill.serviceCharge / split.itemsSubtotal) * 100) : 0;
  return (
    <section className="card pad stack" style={{ gap: 12 }}>
      <div className="grid-2">
        <label className="field">
          Service charge
          <input
            key={`s${bill.serviceCharge}`}
            inputMode="decimal"
            defaultValue={bill.serviceCharge}
            onBlur={(e) =>
              toNum(e.target.value) !== bill.serviceCharge && op({ type: "setCharges", serviceCharge: toNum(e.target.value) })
            }
          />
        </label>
        <label className="field">
          Tip
          <input
            key={`t${bill.tip}`}
            inputMode="decimal"
            defaultValue={bill.tip}
            onBlur={(e) => toNum(e.target.value) !== bill.tip && op({ type: "setCharges", tip: toNum(e.target.value) })}
          />
        </label>
      </div>
      <p className="muted small">Shared in proportion to what each person had.</p>
      <div className="totals">
        <div>
          <span>Items</span>
          <span>{formatMoney(split.itemsSubtotal, bill.currency)}</span>
        </div>
        {bill.serviceCharge > 0 && (
          <div>
            <span>Service{pct ? ` ${pct}%` : ""}</span>
            <span>{formatMoney(bill.serviceCharge, bill.currency)}</span>
          </div>
        )}
        {bill.tip > 0 && (
          <div>
            <span>Tip</span>
            <span>{formatMoney(bill.tip, bill.currency)}</span>
          </div>
        )}
        <div className="total">
          <span>Total</span>
          <span>{formatMoney(split.computedTotal, bill.currency)}</span>
        </div>
      </div>
    </section>
  );
}
