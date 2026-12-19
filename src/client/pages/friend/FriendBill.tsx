import { useEffect, useMemo, useRef, useState } from "react";
import type { Bill } from "../../../shared/types.ts";
import { deviceToken } from "../../lib/device.ts";
import { loadMe, saveMe } from "../../lib/friend.ts";
import { useBill } from "../../lib/useBill.ts";
import { ConnBadge } from "../../components/ConnBadge.tsx";
import { Icon } from "../../components/icons.tsx";
import { Picker } from "./Picker.tsx";
import { Ticking } from "./Ticking.tsx";

/** /b/:id — what friends open: pick a name, then tick. */
export function FriendBill({ id }: { id: string }) {
  const [me, setMe] = useState<string | null>(() => loadMe(id));
  const [pending, setPending] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const confirmed = useRef(false);
  const token = useMemo(deviceToken, []);

  const forget = (message: string | null) => {
    setMe(null);
    saveMe(id, null);
    confirmed.current = false;
    setPickError(message);
  };

  const { bill, setBill, conn, error, notFound, send } = useBill(id, (msg) => {
    if (msg.type === "pickResult") {
      setPending(false);
      if (msg.ok) {
        setMe(msg.personId);
        saveMe(id, msg.personId);
        confirmed.current = true;
        setPickError(null);
      } else {
        setPickError(msg.message ?? "That name is taken.");
      }
    } else if (msg.type === "error" && msg.message.includes("already taken")) {
      forget(msg.message);
    }
  });

  // Our name was removed, or reset by the host (or never confirmed on this server): pick again.
  useEffect(() => {
    if (!bill || !me) return;
    const p = bill.people.find((x) => x.id === me);
    if (!p) forget(null);
    else if (!p.claimed) forget(confirmed.current ? "The host unlinked your name — pick it again." : null);
    else confirmed.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bill, me]);

  if (notFound)
    return (
      <main className="page center">
        <h1>Bill not found</h1>
        <p className="muted">The link may be wrong.</p>
      </main>
    );
  if (!bill)
    return (
      <main className="page center">
        <div className="spinner" />
      </main>
    );

  if (bill.status === "draft") {
    return (
      <main className="page center">
        <div className="icon-tile">
          <Icon.Receipt size={26} />
        </div>
        <h1>{bill.title}</h1>
        <p className="muted">The host is still checking the bill. This page updates by itself.</p>
        <ConnBadge conn={conn} />
      </main>
    );
  }

  if (!me) {
    return (
      <Picker
        bill={bill}
        pending={pending}
        error={pickError}
        onPick={(personId) => {
          setPickError(null);
          if (send({ type: "pick", personId, token })) setPending(true);
          else setPickError("Not connected yet — try again in a second.");
        }}
        onJoin={(name) => {
          setPickError(null);
          if (send({ type: "join", name, token })) setPending(true);
          else setPickError("Not connected yet — try again in a second.");
        }}
      />
    );
  }

  const person = bill.people.find((p) => p.id === me)!;
  if (!person) return null;
  const open = bill.status === "open";

  function setShares(itemId: string, shares: number) {
    if (!open || !bill) return;
    // Optimistic update; the server's broadcast is the source of truth.
    const next: Bill = structuredClone(bill);
    const c = (next.claims[itemId] ??= {});
    if (shares <= 0) delete c[me!];
    else c[me!] = shares;
    setBill(next);
    send({ type: "claim", itemId, personId: me!, shares, token });
  }

  function setDone(done: boolean) {
    if (!bill) return;
    const next: Bill = structuredClone(bill);
    const p = next.people.find((x) => x.id === me);
    if (p) p.done = done;
    setBill(next);
    send({ type: "done", personId: me!, token, done });
  }

  function release() {
    if (me) send({ type: "release", personId: me, token });
    forget(null);
  }

  return (
    <Ticking
      bill={bill}
      me={me}
      conn={conn}
      error={error}
      open={open}
      setShares={setShares}
      setDone={setDone}
      onNotMe={release}
    />
  );
}
