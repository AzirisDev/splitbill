import type { Person } from "../../shared/types.ts";
import { Icon } from "./icons.tsx";

/** Friend progress: Not opened → Ticking… → Done. */

export type PersonStatus = "not-opened" | "ticking" | "done";

export function personStatus(p: Person): PersonStatus {
  if (p.done) return "done";
  if (p.claimed) return "ticking";
  return "not-opened";
}

export function StatusLabel({ person }: { person: Person }) {
  const s = personStatus(person);
  return (
    <span className={`status ${s}`}>
      {s === "done" && <Icon.Check size={13} />}
      {s === "done" ? "Done" : s === "ticking" ? "Ticking…" : "Not opened"}
    </span>
  );
}
