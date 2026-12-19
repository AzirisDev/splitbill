import { useMemo, useState } from "react";
import type { Bill } from "../../../shared/types.ts";
import { computeSplit, formatMoney } from "../../../shared/split.ts";
import { BackHome } from "../../components/BackHome.tsx";
import { Icon } from "../../components/icons.tsx";
import { ItemsEditor } from "./ItemsEditor.tsx";
import { Charges } from "./Charges.tsx";
import { People } from "./People.tsx";
import type { OpFn } from "./types.ts";

/** Draft / edit view: fix what Gemini read, set charges, add people, then open the bill. */
export function Review({
  bill,
  op,
  error,
  editing,
  onDoneEditing,
}: {
  bill: Bill;
  op: OpFn;
  error: string | null;
  editing: boolean;
  onDoneEditing: () => void;
}) {
  const split = useMemo(() => computeSplit(bill), [bill]);
  const [showPhoto, setShowPhoto] = useState(false);
  const uncertain = bill.items.filter((i) => i.uncertain).length;
  const mismatch = split.receiptMismatch;
  const canOpen = bill.items.length > 0 && bill.people.length > 0;

  return (
    <main className="page with-footer">
      <div className="topbar">
        <BackHome />
        {bill.status === "draft" ? (
          <span className="pill warn">Draft · only you</span>
        ) : (
          <span className="pill info">Editing</span>
        )}
      </div>

      <div className="title-block">
        <input
          className="h1-input"
          aria-label="Bill name"
          defaultValue={bill.title}
          key={bill.title}
          style={{
            font: "700 26px/32px Inter, system-ui, sans-serif",
            letterSpacing: "-0.6px",
            border: 0,
            background: "transparent",
            color: "var(--text)",
            padding: 0,
          }}
          onBlur={(e) => e.target.value !== bill.title && op({ type: "setTitle", title: e.target.value })}
        />
        <p className="muted small">Check the items, add yourself, then open it for friends.</p>
      </div>

      {error && <div className="banner err">{error}</div>}

      {(bill.receiptTotal != null || bill.hasPhoto) && (
        <div className="card pad">
          <div className="row">
            <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {mismatch == null ? (
                <span style={{ fontWeight: 600 }}>Receipt photo</span>
              ) : Math.abs(mismatch) < 1 ? (
                <span className="row" style={{ color: "var(--accent)", fontWeight: 600, fontSize: 14, gap: 6 }}>
                  <Icon.Check /> Matches the receipt
                </span>
              ) : (
                <span className="row" style={{ color: "var(--warn)", fontWeight: 600, fontSize: 14, gap: 6 }}>
                  <Icon.Alert /> {formatMoney(Math.abs(mismatch), bill.currency)} {mismatch > 0 ? "more" : "less"} than the
                  receipt
                </span>
              )}
              {bill.receiptTotal != null && (
                <span className="muted small">Receipt total {formatMoney(bill.receiptTotal, bill.currency)}</span>
              )}
            </div>
            {bill.hasPhoto && (
              <button className="link-btn" style={{ padding: 10 }} onClick={() => setShowPhoto((s) => !s)}>
                {showPhoto ? "Hide photo" : "View photo"}
              </button>
            )}
          </div>
          {showPhoto && <img className="receipt-photo" src={`/api/bills/${bill.id}/photo`} alt="Receipt" />}
        </div>
      )}

      {uncertain > 0 && (
        <div className="banner warn">
          <Icon.Alert /> {uncertain === 1 ? "1 line" : `${uncertain} lines`} hard to read — check{" "}
          {uncertain === 1 ? "it" : "them"} against the photo.
        </div>
      )}

      <ItemsEditor bill={bill} op={op} />
      <Charges bill={bill} op={op} />
      <People bill={bill} op={op} />

      <div className="footer">
        <div className="footer-inner">
          {editing ? (
            <button className="btn primary big block" onClick={onDoneEditing}>
              Done editing
            </button>
          ) : (
            <button
              className="btn primary big block"
              disabled={!canOpen}
              onClick={() => op({ type: "setStatus", status: "open" })}
            >
              {canOpen ? (
                <>
                  Open for friends <Icon.Arrow />
                </>
              ) : bill.items.length === 0 ? (
                "Add at least one item"
              ) : (
                "Add yourself first"
              )}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
