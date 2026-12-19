import { useState } from "react";
import type { Bill } from "../../../shared/types.ts";
import { Avatar } from "../../components/Avatar.tsx";
import { Icon } from "../../components/icons.tsx";
import type { OpFn } from "./types.ts";

export function People({ bill, op }: { bill: Bill; op: OpFn }) {
  const [name, setName] = useState("");
  function add() {
    if (!name.trim()) return;
    op({ type: "addPerson", name });
    setName("");
  }
  return (
    <section className="stack">
      <div className="title-block">
        <h2>People</h2>
        <p className="muted small">
          {bill.people.length === 0
            ? "Add yourself first — you paid the bill."
            : "Friends can also add themselves from the link. Tap a name to make them the payer."}
        </p>
      </div>
      {bill.people.length > 0 && (
        <div className="chips">
          {bill.people.map((p) => {
            const payer = bill.payerId === p.id;
            return (
              <span key={p.id} className={`chip ${payer ? "payer" : ""}`}>
                <Avatar bill={bill} person={p} small />
                <span
                  role="button"
                  tabIndex={0}
                  style={{ cursor: payer ? "default" : "pointer" }}
                  onClick={() => !payer && op({ type: "setPayer", personId: p.id })}
                  onKeyDown={(e) => e.key === "Enter" && !payer && op({ type: "setPayer", personId: p.id })}
                >
                  {p.name}
                  {payer ? " · paid" : ""}
                </span>
                <button
                  aria-label={`Remove ${p.name}`}
                  onClick={() =>
                    confirm(`Remove ${p.name}? Their ticks will be cleared.`) && op({ type: "removePerson", personId: p.id })
                  }
                >
                  <Icon.Close size={14} />
                </button>
              </span>
            );
          })}
        </div>
      )}
      <div className="row">
        <input
          className="field grow"
          placeholder={bill.people.length === 0 ? "Your name" : "Name"}
          aria-label="Person name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <button className="btn" onClick={add}>
          Add
        </button>
      </div>
    </section>
  );
}
