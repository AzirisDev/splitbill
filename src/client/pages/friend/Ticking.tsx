import { useMemo, useState } from "react";
import type { Bill } from "../../../shared/types.ts";
import { computeSplit, formatMoney } from "../../../shared/split.ts";
import { unitsLeft } from "../../lib/friend.ts";
import type { ConnState } from "../../lib/useBill.ts";
import { Avatar } from "../../components/Avatar.tsx";
import { ConnBadge } from "../../components/ConnBadge.tsx";
import { Icon } from "../../components/icons.tsx";
import { StatusLabel } from "../../components/StatusLabel.tsx";
import { ClaimRow } from "./ClaimRow.tsx";
import { HowItWorks } from "./HowItWorks.tsx";
import { MyFooter } from "./MyFooter.tsx";

/** The main friend screen: items to tick, everyone's totals, your share. */
export function Ticking({
  bill,
  me,
  conn,
  error,
  open,
  setShares,
  setDone,
  onNotMe,
}: {
  bill: Bill;
  me: string;
  conn: ConnState;
  error: string | null;
  open: boolean;
  setShares: (itemId: string, n: number) => void;
  setDone: (done: boolean) => void;
  onNotMe: () => void;
}) {
  const split = useMemo(() => computeSplit(bill), [bill]);
  const [filter, setFilter] = useState<"all" | "left">("all");
  const person = bill.people.find((p) => p.id === me)!;
  const leftItems = bill.items.filter((it) => unitsLeft(bill, it) > 0);
  const shown = filter === "left" ? leftItems : bill.items;
  // Help stays open until the first tick, then collapses once (and stays however they leave it).
  const hasTicked = (split.people.find((t) => t.personId === me)?.subtotal ?? 0) > 0;

  return (
    <main className="page with-footer">
      <div className="row between">
        <span className="muted small">
          Hi {person.name} ·{" "}
          <button className="link-btn" onClick={onNotMe}>
            Not you?
          </button>
        </span>
        {open ? (
          <ConnBadge conn={conn} />
        ) : (
          <span className="pill">
            <Icon.Lock size={13} /> Locked
          </span>
        )}
      </div>
      <h1>{bill.title}</h1>

      {error && <div className="banner err">{error}</div>}

      {!open ? (
        <div className="banner warn">
          <Icon.Lock size={16} /> The bill is locked. Ask the host if something's wrong.
        </div>
      ) : split.unclaimed >= 1 ? (
        <div className="banner warn">
          <Icon.Alert /> {formatMoney(split.unclaimed, bill.currency)} still unclaimed
        </div>
      ) : (
        <div className="banner ok">
          <Icon.Check /> Every item is claimed
        </div>
      )}

      <HowItWorks bill={bill} defaultOpen={split.people.find((t) => t.personId === me)?.subtotal === 0} key={String(hasTicked)} />

      <div className="row between">
        <div className="filters" role="group" aria-label="Show">
          <button className="filter" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            All <span className="count">{bill.items.length}</span>
          </button>
          <button className="filter" aria-pressed={filter === "left"} onClick={() => setFilter("left")}>
            Unclaimed <span className="count">{leftItems.length}</span>
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="muted small" style={{ textAlign: "center", padding: 24 }}>
          Nothing left to claim.
        </p>
      ) : (
        <ul className="claim-list">
          {shown.map((it) => (
            <ClaimRow key={it.id} item={it} bill={bill} me={me} open={open} setShares={setShares} />
          ))}
        </ul>
      )}

      <section className="stack" style={{ marginTop: 8 }}>
        <h2>Everyone</h2>
        <div className="card" style={{ overflow: "hidden" }}>
          {split.people.map((t) => {
            const p = bill.people.find((x) => x.id === t.personId)!;
            return (
              <div key={p.id} className="list-row">
                <Avatar bill={bill} person={p} small />
                <span className="grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ fontWeight: p.id === me ? 700 : 500 }}>
                    {p.name}
                    {p.id === me ? " (you)" : ""}
                  </span>
                  <span className="small">
                    {bill.payerId === p.id ? <span className="muted">paid the bill · </span> : null}
                    <StatusLabel person={p} />
                  </span>
                </span>
                <span className="amount">{formatMoney(t.rounded, bill.currency)}</span>
              </div>
            );
          })}
        </div>
      </section>

      <MyFooter bill={bill} me={me} open={open} setDone={setDone} />
    </main>
  );
}
