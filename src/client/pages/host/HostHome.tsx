import { useEffect, useRef, useState } from "react";
import type { BillListEntry } from "../../../shared/types.ts";
import { formatMoney } from "../../../shared/split.ts";
import { api } from "../../lib/api.ts";
import { compressImage } from "../../lib/image.ts";
import { navigate } from "../../lib/router.ts";
import { Icon } from "../../components/icons.tsx";
import { Reading } from "./Reading.tsx";

/** /host — new bill (camera / upload / manual) and bill history. */
export function HostHome() {
  const [bills, setBills] = useState<BillListEntry[] | null>(null);
  const [reading, setReading] = useState<{ preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .listBills()
      .then(setBills)
      .catch((e) => setError(e.message));
  }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    const preview = URL.createObjectURL(file);
    setReading({ preview });
    try {
      const blob = await compressImage(file);
      const bill = await api.createFromPhoto(blob);
      navigate(`/host/bills/${bill.id}`);
    } catch (e) {
      setError((e as Error).message);
      setReading(null);
    } finally {
      URL.revokeObjectURL(preview);
    }
  }

  async function manual() {
    setBusy(true);
    try {
      const bill = await api.createManual();
      navigate(`/host/bills/${bill.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (reading) return <Reading preview={reading.preview} />;

  return (
    <main className="page">
      <div className="topbar">
        <div className="wordmark">
          split<span>.</span>
        </div>
      </div>

      <div className="card hero">
        <div className="icon-tile">
          <Icon.Receipt size={24} />
        </div>
        <div className="title-block">
          <h1>New bill</h1>
          <p className="muted">Snap the receipt. Items, service and total are read for you.</p>
        </div>
        <div className="stack">
          <button className="btn primary big" disabled={busy} onClick={() => cameraRef.current?.click()}>
            <Icon.Camera /> Take photo
          </button>
          <button className="btn big" disabled={busy} onClick={() => uploadRef.current?.click()}>
            <Icon.Image /> Upload from gallery
          </button>
          <button className="btn ghost" disabled={busy} onClick={manual}>
            Enter items manually
          </button>
        </div>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <input ref={uploadRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />

      {error && (
        <div className="banner err" role="alert">
          {error}
        </div>
      )}

      <div className="row between" style={{ marginTop: 8 }}>
        <h2 style={{ fontSize: 17 }}>Recent</h2>
        {bills && bills.length > 0 && <span className="muted small">{bills.length} bills</span>}
      </div>
      {bills === null && !error && <p className="muted small">Loading…</p>}
      {bills?.length === 0 && <p className="muted small">No bills yet.</p>}
      {bills && bills.length > 0 && (
        <div className="card" style={{ overflow: "hidden" }}>
          {bills.map((b) => (
            <BillRow key={b.id} b={b} />
          ))}
        </div>
      )}
    </main>
  );
}

function BillRow({ b }: { b: BillListEntry }) {
  const cur = b.currency ?? "KZT";
  const settled = b.status === "locked" && (b.toCollect ?? 0) < 1;
  const date = new Date(b.createdAt);
  const isToday = date.toDateString() === new Date().toDateString();
  return (
    <a
      className="list-row"
      href={`/host/bills/${b.id}`}
      onClick={(e) => {
        e.preventDefault();
        navigate(`/host/bills/${b.id}`);
      }}
    >
      <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <span style={{ fontWeight: 600 }}>{b.title}</span>
        <span className="muted small">
          {isToday ? "Today" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          {b.peopleCount ? ` · ${b.peopleCount} people` : ""}
          {b.total ? ` · ${formatMoney(b.total, cur)}` : ""}
        </span>
      </div>
      {b.status === "draft" ? (
        <span className="pill warn">Draft</span>
      ) : settled ? (
        <span className="pill">Settled</span>
      ) : (b.toCollect ?? 0) >= 1 ? (
        <div style={{ textAlign: "right" }}>
          <div className="amount">{formatMoney(b.toCollect!, cur)}</div>
          <div className="muted small">to collect</div>
        </div>
      ) : (
        <span className="pill accent">Open</span>
      )}
    </a>
  );
}
