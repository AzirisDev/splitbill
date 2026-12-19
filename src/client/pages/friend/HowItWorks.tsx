import type { Bill } from "../../../shared/types.ts";
import { Icon } from "../../components/icons.tsx";

export function HowItWorks({ bill, defaultOpen }: { bill: Bill; defaultOpen: boolean }) {
  const payer = bill.people.find((p) => p.id === bill.payerId);
  return (
    <details className="card how" open={defaultOpen}>
      <summary>
        <span className="how-q" aria-hidden="true">
          ?
        </span>
        <span className="grow">How it works</span>
        <span className="how-chev" aria-hidden="true">
          <Icon.Chevron />
        </span>
      </summary>
      <ol>
        <li>
          <strong>Pick your name</strong> or add it. It gets linked to this phone, so only you can tick for yourself.
        </li>
        <li>
          <strong>Tap everything you had.</strong> Shared a dish? Everyone who ticks it splits the price. Had more than your part?
          Tap <b>+</b>.
        </li>
        <li>
          <strong>Service and tip</strong> are added in proportion to what you had, so nobody pays for someone else's steak.
        </li>
        <li>
          <strong>Press "I'm done".</strong> Your total is at the bottom — send it to {payer ? payer.name : "whoever paid"}.
        </li>
      </ol>
      <p className="muted small">Ticks update live for everyone. Amber means nobody has claimed it yet.</p>
    </details>
  );
}
