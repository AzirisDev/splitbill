import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyClientMessage,
  applyHostOp,
  createBill,
  MAX_PEOPLE,
  TAKEN,
  type BillState,
} from "../src/worker/durable/bill-ops.ts";

const PHONE_A = "phone-a-0000000000000000";
const PHONE_B = "phone-b-0000000000000000";

/** Open bill: Pizza (1) 6000, Beer (2) 2000, host "Azim" as payer. */
function openBill(): BillState {
  const bill = createBill(
    "testbill01",
    {
      merchant: "Cafe",
      currency: "KZT",
      items: [
        { name: "Pizza", qty: 1, lineTotal: 6000 },
        { name: "Beer", qty: 2, lineTotal: 2000 },
      ],
      serviceCharge: 0,
      tip: 0,
      total: 8000,
    },
    false,
    "KZT",
  );
  const s: BillState = { bill, tokens: {} };
  applyHostOp(s, { type: "addPerson", name: "Azim" });
  applyHostOp(s, { type: "setStatus", status: "open" });
  return s;
}
const item = (s: BillState, name: string) => s.bill.items.find((i) => i.name === name)!.id;
const person = (s: BillState, name: string) => s.bill.people.find((p) => p.name === name)!;
function join(s: BillState, name: string, token: string) {
  const r = applyClientMessage(s, { type: "join", name, token });
  assert.equal(r.reply?.type, "pickResult");
  return r;
}

test("first person the host adds becomes the payer; friends who join never do", () => {
  const s = openBill();
  const azim = person(s, "Azim");
  assert.equal(s.bill.payerId, azim.id);
  join(s, "Dana", PHONE_A);
  assert.equal(s.bill.payerId, azim.id);
});

test("join links the name to the phone and rejects duplicates (case-insensitive)", () => {
  const s = openBill();
  const r = join(s, "Dana", PHONE_A);
  assert.deepEqual(r.reply && r.reply.type === "pickResult" && r.reply.ok, true);
  assert.equal(person(s, "Dana").claimed, true);
  const dup = applyClientMessage(s, { type: "join", name: "dana", token: PHONE_B });
  assert.equal(dup.changed, false);
  assert.match(dup.reply?.type === "pickResult" ? (dup.reply.message ?? "") : "", /Dana is already on the list/);
});

test("join is refused when the bill isn't open or is full", () => {
  const s = openBill();
  applyHostOp(s, { type: "setStatus", status: "draft" });
  const r = applyClientMessage(s, { type: "join", name: "Dana", token: PHONE_A });
  assert.equal(r.reply?.type === "pickResult" && r.reply.ok, false);

  applyHostOp(s, { type: "setStatus", status: "open" });
  for (let i = s.bill.people.length; i < MAX_PEOPLE; i++) applyHostOp(s, { type: "addPerson", name: `P${i}` });
  const full = applyClientMessage(s, { type: "join", name: "Late", token: PHONE_A });
  assert.match(full.reply?.type === "pickResult" ? (full.reply.message ?? "") : "", /full/);
});

test("a name picked on one phone is taken for every other phone", () => {
  const s = openBill();
  const azim = person(s, "Azim").id;
  assert.equal(applyClientMessage(s, { type: "pick", personId: azim, token: PHONE_A }).changed, true);
  const r = applyClientMessage(s, { type: "pick", personId: azim, token: PHONE_B });
  assert.equal(r.reply?.type === "pickResult" && r.reply.message, TAKEN);
  const tick = applyClientMessage(s, { type: "claim", itemId: item(s, "Pizza"), personId: azim, shares: 1, token: PHONE_B });
  assert.equal(tick.reply?.type, "error");
  assert.deepEqual(s.bill.claims, {});
});

test("one phone holds one name: picking another frees the first", () => {
  const s = openBill();
  join(s, "Dana", PHONE_A);
  applyClientMessage(s, { type: "pick", personId: person(s, "Azim").id, token: PHONE_A });
  assert.equal(person(s, "Dana").claimed, false);
  assert.equal(person(s, "Azim").claimed, true);
});

test("release frees the name, but only from the phone that holds it", () => {
  const s = openBill();
  const azim = person(s, "Azim").id;
  applyClientMessage(s, { type: "pick", personId: azim, token: PHONE_A });
  assert.equal(applyClientMessage(s, { type: "release", personId: azim, token: PHONE_B }).changed, false);
  assert.equal(person(s, "Azim").claimed, true);
  applyClientMessage(s, { type: "release", personId: azim, token: PHONE_A });
  assert.equal(person(s, "Azim").claimed, false);
});

test("host reset unlinks the phone and clears done", () => {
  const s = openBill();
  const azim = person(s, "Azim").id;
  applyClientMessage(s, { type: "pick", personId: azim, token: PHONE_A });
  applyClientMessage(s, { type: "done", personId: azim, token: PHONE_A, done: true });
  applyHostOp(s, { type: "resetPerson", personId: azim });
  assert.equal(person(s, "Azim").claimed, false);
  assert.equal(person(s, "Azim").done, false);
  assert.equal(applyClientMessage(s, { type: "pick", personId: azim, token: PHONE_B }).changed, true);
});

test("removing a person clears their ticks and their phone link", () => {
  const s = openBill();
  join(s, "Dana", PHONE_A);
  const dana = person(s, "Dana").id;
  applyClientMessage(s, { type: "claim", itemId: item(s, "Pizza"), personId: dana, shares: 1, token: PHONE_A });
  applyHostOp(s, { type: "removePerson", personId: dana });
  assert.deepEqual(s.bill.claims, {});
  assert.equal(s.tokens[dana], undefined);
});

test("the bill locks itself once everyone is done and nothing is unclaimed", () => {
  const s = openBill();
  join(s, "Dana", PHONE_A);
  const dana = person(s, "Dana").id;
  const azim = person(s, "Azim").id;
  applyClientMessage(s, { type: "pick", personId: azim, token: PHONE_B });
  applyClientMessage(s, { type: "claim", itemId: item(s, "Pizza"), personId: dana, shares: 1, token: PHONE_A });
  applyClientMessage(s, { type: "claim", itemId: item(s, "Beer"), personId: azim, shares: 1, token: PHONE_B });
  applyClientMessage(s, { type: "done", personId: dana, token: PHONE_A, done: true });
  applyClientMessage(s, { type: "done", personId: azim, token: PHONE_B, done: true });
  assert.equal(s.bill.status, "open", "one beer is still unclaimed");

  applyHostOp(s, { type: "claim", itemId: item(s, "Beer"), personId: azim, shares: 2 });
  assert.equal(s.bill.status, "locked");

  const late = applyClientMessage(s, { type: "claim", itemId: item(s, "Pizza"), personId: dana, shares: 0, token: PHONE_A });
  assert.equal(late.reply?.type, "error");
});

test("device tokens never appear in the bill that is broadcast", () => {
  const s = openBill();
  join(s, "Dana", PHONE_A);
  assert.ok(!JSON.stringify(s.bill).includes(PHONE_A));
});

test("bad tokens and unknown people are rejected", () => {
  const s = openBill();
  assert.equal(applyClientMessage(s, { type: "join", name: "X", token: "short" }).reply?.type, "error");
  assert.equal(applyClientMessage(s, { type: "pick", personId: "nobody", token: PHONE_A }).reply?.type, "error");
});

test("editing or confirming a doubtful line clears its flag", () => {
  const bill = createBill(
    "testbill02",
    {
      merchant: "",
      currency: "KZT",
      items: [
        { name: "Plov?", qty: 1, lineTotal: 3000, uncertain: true },
        { name: "Tea", qty: 1, lineTotal: 500, uncertain: true },
      ],
      serviceCharge: 0,
      tip: 0,
      total: 3500,
    },
    true,
    "KZT",
  );
  const s: BillState = { bill, tokens: {} };
  applyHostOp(s, { type: "updateItem", itemId: bill.items[0].id, name: "Plov" });
  applyHostOp(s, { type: "confirmItem", itemId: bill.items[1].id });
  assert.ok(bill.items.every((i) => !i.uncertain));
});

test("shares are clamped to whole numbers between 0 and 99", () => {
  const s = openBill();
  const azim = person(s, "Azim").id;
  applyHostOp(s, { type: "claim", itemId: item(s, "Pizza"), personId: azim, shares: 1e9 });
  assert.equal(s.bill.claims[item(s, "Pizza")][azim], 99);
  applyHostOp(s, { type: "claim", itemId: item(s, "Pizza"), personId: azim, shares: -5 });
  assert.equal(s.bill.claims[item(s, "Pizza")], undefined);
});
