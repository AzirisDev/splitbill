import { useMemo } from "react";
import type { Bill } from "../../../shared/types.ts";
import { computeSplit, formatMoney } from "../../../shared/split.ts";
import { Icon } from "../../components/icons.tsx";

/** Sticky footer: your share and the "I'm done" button. */
export function MyFooter({ bill, me, open, setDone }: { bill: Bill; me: string; open: boolean; setDone: (d: boolean) => void }) {
  const split = useMemo(() => computeSplit(bill), [bill]);
  const t = split.people.find((p) => p.personId === me);
  const person = bill.people.find((p) => p.id === me);
  if (!t || !person) return null;
  const payer = bill.people.find((p) => p.id === bill.payerId);
  const nothing = t.subtotal === 0;

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {nothing ? (
            <>
              <span className="muted small">Your share</span>
              <span style={{ fontSize: 18, fontWeight: 600 }}>Tick what you had</span>
            </>
          ) : (
            <>
              <span className="muted small">
                {payer && payer.id !== me ? `Your share · send to ${payer.name}` : "Your share"}
              </span>
              <span className="big-total">{formatMoney(t.rounded, bill.currency)}</span>
              <span className="muted small">
                {formatMoney(t.subtotal, bill.currency)} + {formatMoney(t.extras, bill.currency)} service
              </span>
            </>
          )}
        </div>
        {open &&
          (person.done ? (
            <button className="btn soft" onClick={() => setDone(false)} title="Tap to change your ticks">
              <Icon.Check /> Done
            </button>
          ) : (
            <button
              className="btn primary"
              onClick={() => (!nothing || confirm("You haven't ticked anything. Mark yourself done anyway?")) && setDone(true)}
            >
              I'm done
            </button>
          ))}
      </div>
    </footer>
  );
}
