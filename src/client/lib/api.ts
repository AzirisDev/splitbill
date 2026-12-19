import type { Bill, BillListEntry, HostOp } from "../../shared/types.ts";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {
      /* not json — e.g. Cloudflare Access login page */
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getBill: (id: string) => fetch(`/api/bills/${id}`).then((r) => json<Bill>(r)),

  listBills: () => fetch(`/api/host/bills`).then((r) => json<BillListEntry[]>(r)),

  createFromPhoto: (photo: Blob) => {
    const form = new FormData();
    form.append("photo", photo, "receipt.jpg");
    return fetch(`/api/host/bills`, { method: "POST", body: form }).then((r) => json<Bill>(r));
  },

  createManual: () => fetch(`/api/host/bills/manual`, { method: "POST" }).then((r) => json<Bill>(r)),

  op: (id: string, op: HostOp) =>
    fetch(`/api/host/bills/${id}/ops`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(op),
    }).then((r) => json<Bill>(r)),
};
