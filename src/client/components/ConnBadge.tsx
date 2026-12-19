import type { ConnState } from "../lib/useBill.ts";

/** "live" / "connecting" / "offline" pill for the WebSocket. */

export function ConnBadge({ conn }: { conn: ConnState }) {
  if (conn === "live")
    return (
      <span className="pill accent" title="Updates live">
        <span className="dot live" /> live
      </span>
    );
  return (
    <span className={`pill ${conn === "offline" ? "conn-offline" : ""}`}>
      <span className="dot" /> {conn === "connecting" ? "connecting" : "offline"}
    </span>
  );
}
