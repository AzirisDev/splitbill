import type { Bill, Person } from "../../shared/types.ts";

/** A stable colour per person, by their position in the bill. */

const TINTS: [string, string, string, string][] = [
  // light bg, light fg, dark bg, dark fg
  ["#e6efea", "#0e6b53", "#15302a", "#6fe0bb"],
  ["#f7e8da", "#8a4510", "#3a2816", "#f3b27a"],
  ["#e3ebf7", "#1d4e8f", "#182a42", "#9cc0f5"],
  ["#f3e3ee", "#7a2c61", "#3a1a30", "#eea4d4"],
  ["#ece7f8", "#4b3591", "#251e3f", "#bba9f2"],
  ["#f6efd6", "#6e5300", "#332a0e", "#e8cc72"],
];
const dark = typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches;

export function tintFor(bill: Bill, personId: string) {
  const i = Math.max(
    0,
    bill.people.findIndex((p) => p.id === personId),
  );
  const t = TINTS[i % TINTS.length];
  return dark ? { background: t[2], color: t[3] } : { background: t[0], color: t[1] };
}

export function Avatar({ bill, person, small, muted }: { bill: Bill; person: Person; small?: boolean; muted?: boolean }) {
  return (
    <span className={`avatar ${small ? "sm" : ""} ${muted ? "muted" : ""}`} style={tintFor(bill, person.id)} aria-hidden="true">
      {person.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
