import { useState } from "react";
import type { Bill, Item } from "../../../shared/types.ts";
import { totalSharesFor } from "../../../shared/split.ts";
import { Icon } from "../../components/icons.tsx";
import { toNum } from "../../lib/parse.ts";
import type { OpFn } from "./types.ts";

export function ItemsEditor({ bill, op }: { bill: Bill; op: OpFn }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");

  function add() {
    if (!name.trim() || !price) return;
    op({ type: "addItem", name, qty: Number(qty) || 1, lineTotal: Number(price.replace(/\s/g, "").replace(",", ".")) });
    setName("");
    setPrice("");
    setQty("1");
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Items</h2>
        <span className="muted small">name · qty · line total</span>
      </div>
      {bill.items.map((it) => (
        <ItemRow key={it.id} item={it} bill={bill} op={op} />
      ))}
      <div className="add-row">
        <input
          className="field"
          placeholder="Add item"
          aria-label="New item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="field"
          style={{ width: 52, flex: "none", textAlign: "center" }}
          aria-label="Quantity"
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
        <input
          className="field"
          style={{ width: 92, flex: "none" }}
          aria-label="Line total"
          inputMode="decimal"
          placeholder="Price"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <button className="btn soft small" style={{ height: 44, width: 44, padding: 0 }} aria-label="Add item" onClick={add}>
          <Icon.Plus />
        </button>
      </div>
    </section>
  );
}

function ItemRow({ item, bill, op }: { item: Item; bill: Bill; op: OpFn }) {
  const shares = totalSharesFor(bill, item.id);
  return (
    <div className={`item-edit ${item.uncertain ? "uncertain" : ""}`}>
      {item.uncertain && (
        <span style={{ color: "var(--warn)", display: "flex" }} title="Hard to read">
          <Icon.Alert />
        </span>
      )}
      <input
        className="name"
        aria-label="Item name"
        key={`n${item.name}`}
        defaultValue={item.name}
        onBlur={(e) => e.target.value !== item.name && op({ type: "updateItem", itemId: item.id, name: e.target.value })}
      />
      <input
        className="qty"
        aria-label="Quantity"
        inputMode="numeric"
        key={`q${item.qty}`}
        defaultValue={item.qty}
        onBlur={(e) =>
          toNum(e.target.value) !== item.qty && op({ type: "updateItem", itemId: item.id, qty: toNum(e.target.value) })
        }
      />
      <input
        className="price"
        aria-label="Line total"
        inputMode="decimal"
        key={`p${item.lineTotal}`}
        defaultValue={item.lineTotal}
        onBlur={(e) =>
          toNum(e.target.value) !== item.lineTotal &&
          op({ type: "updateItem", itemId: item.id, lineTotal: toNum(e.target.value) })
        }
      />
      {item.uncertain ? (
        <button className="btn soft small" onClick={() => op({ type: "confirmItem", itemId: item.id })}>
          OK
        </button>
      ) : (
        <button
          className="icon-btn"
          style={{ width: 36, height: 36, color: "var(--faint)" }}
          aria-label={`Remove ${item.name}`}
          onClick={() =>
            (!shares || confirm(`"${item.name}" is already ticked. Remove anyway?`)) &&
            op({ type: "removeItem", itemId: item.id })
          }
        >
          <Icon.Close />
        </button>
      )}
    </div>
  );
}
