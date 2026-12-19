import { useState } from "react";
import type { Bill } from "../../../shared/types.ts";
import { computeSplit, formatMoney } from "../../../shared/split.ts";
import { Avatar } from "../../components/Avatar.tsx";
import { Icon } from "../../components/icons.tsx";
import { HowItWorks } from "./HowItWorks.tsx";

/** "Who are you?": pick a name or add yourself. */
export function Picker({
  bill,
  pending,
  error,
  onPick,
  onJoin,
}: {
  bill: Bill;
  pending: boolean;
  error: string | null;
  onPick: (personId: string) => void;
  onJoin: (name: string) => void;
}) {
  const [joining, setJoining] = useState(bill.people.length <= 1);
  const [name, setName] = useState("");
  const payer = bill.people.find((p) => p.id === bill.payerId);
  const total = computeSplit(bill).computedTotal;
  const locked = bill.status !== "open";

  return (
    <main className="page" style={{ paddingTop: 40 }}>
      <div className="stack" style={{ gap: 20 }}>
        <div className="icon-tile" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
          <Icon.Receipt size={26} />
        </div>
        <div className="title-block" style={{ gap: 8 }}>
          <span className="muted small">
            {bill.title} · {formatMoney(total, bill.currency)}
          </span>
          <h1 className="xl">Who are you?</h1>
          <p className="muted">{payer ? `${payer.name} shared this bill. ` : ""}Pick your name, then tick what you had.</p>
        </div>
      </div>

      {error && <div className="banner err">{error}</div>}
      {locked && <div className="banner warn">This bill is locked.</div>}

      <div className="stack">
        {bill.people.map((p) => {
          const taken = !!p.claimed;
          return (
            <button
              key={p.id}
              className="name-btn"
              disabled={pending || locked}
              onClick={() => onPick(p.id)}
              aria-describedby={taken ? `taken-${p.id}` : undefined}
            >
              <Avatar bill={bill} person={p} muted={taken} />
              <span className="grow" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span className="nm" style={taken ? { color: "var(--muted)" } : undefined}>
                  {p.name}
                </span>
                {taken ? (
                  <span id={`taken-${p.id}`} className="small" style={{ color: "var(--muted)" }}>
                    taken on another phone
                  </span>
                ) : bill.payerId === p.id ? (
                  <span className="muted small">paid the bill</span>
                ) : null}
              </span>
              {taken ? (
                <Icon.Lock />
              ) : (
                <span className="muted" style={{ display: "flex" }}>
                  <Icon.Chevron />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!locked &&
        (joining ? (
          <form
            className="card pad stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) onJoin(name.trim());
            }}
          >
            <label className="field" style={{ color: "var(--text)", fontWeight: 600, fontSize: 15 }}>
              Not on the list? Add your name
              <input
                autoFocus={bill.people.length <= 1}
                maxLength={40}
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button className="btn primary block" disabled={pending || !name.trim()}>
              {pending ? "Joining…" : "Join this bill"}
            </button>
          </form>
        ) : (
          <button className="btn ghost" onClick={() => setJoining(true)}>
            <Icon.Plus /> I'm not on the list
          </button>
        ))}

      <HowItWorks bill={bill} defaultOpen={false} />
    </main>
  );
}
