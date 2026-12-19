import { useMemo, useState } from "react";
import type { Bill } from "../../../shared/types.ts";
import { computeSplit, formatMoney } from "../../../shared/split.ts";
import type { ConnState } from "../../lib/useBill.ts";
import { Avatar } from "../../components/Avatar.tsx";
import { BackHome } from "../../components/BackHome.tsx";
import { ConnBadge } from "../../components/ConnBadge.tsx";
import { Icon } from "../../components/icons.tsx";
import { StatusLabel } from "../../components/StatusLabel.tsx";
import type { OpFn } from "./types.ts";

/** Open / locked view: who owes what, sharing, nudging, payments. */
export function Summary({
  bill,
  op,
  error,
  conn,
  onEdit,
}: {
  bill: Bill;
  op: OpFn;
  error: string | null;
  conn: ConnState;
  onEdit: () => void;
}) {
  const split = useMemo(() => computeSplit(bill), [bill]);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const link = `${location.origin}/b/${bill.id}`;

  const others = split.people.filter((t) => t.personId !== bill.payerId);
  const owed = others.reduce((s, t) => s + t.rounded, 0);
  const collected = others.filter((t) => bill.people.find((p) => p.id === t.personId)?.paid).reduce((s, t) => s + t.rounded, 0);
  const doneCount = bill.people.filter((p) => p.done).length;
  const notDone = bill.people.filter((p) => !p.done && p.id !== bill.payerId);

  async function share(text?: string) {
    const data = { title: bill.title, text: text ?? `Tick what you had at ${bill.title}`, url: link };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch {
        /* cancelled: fall through to copy */
      }
    }
    await navigator.clipboard.writeText(text ? `${text} ${link}` : link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function nudge() {
    const names = notDone.map((p) => p.name);
    const who = names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
    share(`${who}, please tick what you had at ${bill.title} and press Done 🙏`);
  }

  return (
    <main className="page">
      <div className="topbar">
        <BackHome />
        {bill.status === "locked" ? (
          <span className="pill">
            <Icon.Lock size={13} /> Locked
          </span>
        ) : (
          <ConnBadge conn={conn} />
        )}
      </div>

      <div className="title-block">
        <h1>Who owes what</h1>
        <p className="muted">
          {bill.title} · {formatMoney(split.computedTotal, bill.currency)}
        </p>
      </div>

      {error && <div className="banner err">{error}</div>}

      <div className="card pad stack" style={{ gap: 12 }}>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <span className="muted small">Collected</span>
          <span className="muted small">
            <strong style={{ fontSize: 20, color: "var(--text)" }}>{formatMoney(collected, bill.currency)}</strong> of{" "}
            {formatMoney(owed, bill.currency)}
          </span>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={owed} aria-valuenow={collected}>
          <div style={{ width: `${owed ? Math.min(100, (collected / owed) * 100) : 0}%` }} />
        </div>
        <div className="row between small">
          {split.unclaimed >= 1 ? (
            <span style={{ color: "var(--warn)", fontWeight: 500 }}>
              {formatMoney(split.unclaimed, bill.currency)} not claimed yet
            </span>
          ) : (
            <span className="row" style={{ color: "var(--accent)", fontWeight: 500, gap: 6 }}>
              <Icon.Check /> Every item is claimed
            </span>
          )}
          <span className="muted">
            {doneCount} of {bill.people.length} done
          </span>
        </div>
      </div>

      {bill.status === "locked" ? (
        <div className="banner ok">
          <Icon.Lock size={16} />
          <span className="grow">
            {doneCount === bill.people.length ? "Everyone's done — the bill is locked." : "Locked. Friends can't change ticks."}
          </span>
          <button className="link-btn" onClick={() => op({ type: "setStatus", status: "open" })}>
            Reopen
          </button>
        </div>
      ) : (
        <>
          <div className="card sharebar">
            <span className="muted" style={{ display: "flex" }}>
              <Icon.Link />
            </span>
            <code>{link.replace(/^https?:\/\//, "")}</code>
            <button className="btn primary small" style={{ height: 40, padding: "0 16px" }} onClick={() => share()}>
              {copied ? "Copied" : "Share"}
            </button>
          </div>
          {notDone.length > 0 && (
            <button className="btn block" onClick={nudge}>
              <Icon.Bell /> Nudge {notDone.length === 1 ? notDone[0].name : `${notDone.length} people`}
            </button>
          )}
        </>
      )}

      <section className="card" style={{ overflow: "hidden" }}>
        {split.people.map((t) => {
          const p = bill.people.find((x) => x.id === t.personId)!;
          const payer = bill.payerId === p.id;
          const open = expanded === p.id;
          return (
            <div key={p.id} style={{ borderTop: "1px solid var(--line-2)" }} className="person-block">
              <div className="list-row" style={{ borderTop: 0 }}>
                <button
                  className="grow row"
                  style={{
                    all: "unset",
                    flex: 1,
                    minWidth: 0,
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    cursor: "pointer",
                  }}
                  aria-expanded={open}
                  onClick={() => setExpanded(open ? null : p.id)}
                >
                  <Avatar bill={bill} person={p} />
                  <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                    <span style={{ fontWeight: 600 }}>{p.name}</span>
                    <span className="muted small">
                      {payer ? "Paid the bill · " : ""}
                      <StatusLabel person={p} />
                    </span>
                  </span>
                </button>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                  <span className={`amount lg ${p.paid ? "strike" : ""}`}>{formatMoney(t.rounded, bill.currency)}</span>
                  {payer ? (
                    <span className="pill">Payer</span>
                  ) : p.paid ? (
                    <button
                      className="btn soft small"
                      aria-pressed="true"
                      onClick={() => op({ type: "setPaid", personId: p.id, paid: false })}
                    >
                      <Icon.Check size={14} /> Paid
                    </button>
                  ) : (
                    <button
                      className="btn small"
                      aria-pressed="false"
                      onClick={() => op({ type: "setPaid", personId: p.id, paid: true })}
                    >
                      Mark paid
                    </button>
                  )}
                </div>
              </div>
              {open && (
                <div style={{ padding: "0 16px 14px 64px", display: "flex", flexDirection: "column", gap: 10 }}>
                  <span className="muted small">
                    {formatMoney(t.subtotal, bill.currency)} items + {formatMoney(t.extras, bill.currency)} service/tip
                  </span>
                  <div className="row" style={{ flexWrap: "wrap" }}>
                    <button className="btn small" onClick={() => op({ type: "setDone", personId: p.id, done: !p.done })}>
                      {p.done ? "Mark not done" : "Mark done"}
                    </button>
                    {p.claimed && (
                      <button
                        className="btn small"
                        onClick={() =>
                          confirm(`Unlink ${p.name} from their phone? Anyone can then pick the name again. Their ticks stay.`) &&
                          op({ type: "resetPerson", personId: p.id })
                        }
                      >
                        <Icon.Phone /> Unlink phone
                      </button>
                    )}
                    {!payer && (
                      <button
                        className="btn ghost small"
                        onClick={() =>
                          confirm(`Remove ${p.name}? Their ticks will be cleared.`) &&
                          op({ type: "removePerson", personId: p.id })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>
      <p className="muted small">Tap a person for details. Rounded to whole tenge; the payer absorbs the difference.</p>

      <div className="grid-2">
        <button className="btn big" onClick={onEdit}>
          <Icon.Pencil /> Edit bill
        </button>
        {bill.status === "open" ? (
          <button className="btn big" onClick={() => op({ type: "setStatus", status: "locked" })}>
            <Icon.Lock /> Lock bill
          </button>
        ) : (
          <button className="btn big" onClick={() => op({ type: "setStatus", status: "open" })}>
            Reopen
          </button>
        )}
      </div>
    </main>
  );
}
