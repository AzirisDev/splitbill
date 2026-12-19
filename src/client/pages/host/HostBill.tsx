import { useState } from "react";
import type { HostOp } from "../../../shared/types.ts";
import { api } from "../../lib/api.ts";
import { useBill } from "../../lib/useBill.ts";
import { Review } from "./Review.tsx";
import { Summary } from "./Summary.tsx";

/** /host/bills/:id — draft bills show Review, open/locked bills show Summary. */
export function HostBill({ id }: { id: string }) {
  const { bill, setBill, conn, notFound } = useBill(id);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  async function op(o: HostOp) {
    setError(null);
    try {
      setBill(await api.op(id, o));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (notFound)
    return (
      <main className="page center">
        <h1>Bill not found</h1>
      </main>
    );
  if (!bill)
    return (
      <main className="page center">
        <div className="spinner" />
      </main>
    );

  const reviewing = bill.status === "draft" || editing;
  return reviewing ? (
    <Review bill={bill} op={op} error={error} editing={editing} onDoneEditing={() => setEditing(false)} />
  ) : (
    <Summary bill={bill} op={op} error={error} conn={conn} onEdit={() => setEditing(true)} />
  );
}
