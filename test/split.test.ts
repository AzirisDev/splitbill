import { test } from "node:test";
import assert from "node:assert/strict";
import { computeSplit } from "../src/shared/split.ts";
import type { Bill } from "../src/shared/types.ts";

function bill(partial: Partial<Bill>): Bill {
  return {
    id: "b",
    title: "t",
    currency: "KZT",
    status: "open",
    createdAt: 0,
    hasPhoto: false,
    items: [],
    people: [],
    claims: {},
    serviceCharge: 0,
    tip: 0,
    receiptTotal: null,
    payerId: null,
    ...partial,
  };
}

const people = [
  { id: "a", name: "Azim", paid: false },
  { id: "d", name: "Dana", paid: false },
  { id: "r", name: "Arman", paid: false },
];

test("shared pizza split equally, service proportional", () => {
  const b = bill({
    people,
    payerId: "a",
    items: [
      { id: "pizza", name: "Pizza", qty: 1, lineTotal: 6000 },
      { id: "steak", name: "Steak", qty: 1, lineTotal: 9000 },
    ],
    claims: { pizza: { a: 1, d: 1, r: 1 }, steak: { d: 1 } },
    serviceCharge: 1500, // 10%
    receiptTotal: 16500,
  });
  const r = computeSplit(b);
  const by = Object.fromEntries(r.people.map((p) => [p.personId, p]));
  assert.equal(by.a.subtotal, 2000);
  assert.equal(by.d.subtotal, 11000);
  assert.equal(by.a.exact, 2200);
  assert.equal(by.d.exact, 12100);
  assert.equal(r.unclaimed, 0);
  assert.equal(r.receiptMismatch, 0);
  assert.equal(
    r.people.reduce((s, p) => s + p.rounded, 0),
    16500,
  );
});

test("multi-unit item leaves unclaimed units", () => {
  const b = bill({
    people,
    items: [{ id: "beer", name: "Beer", qty: 4, lineTotal: 4000 }],
    claims: { beer: { a: 1, d: 2 } },
  });
  const r = computeSplit(b);
  assert.equal(r.people[0].subtotal, 1000);
  assert.equal(r.people[1].subtotal, 2000);
  assert.equal(r.unclaimed, 1000);
});

test("payer absorbs rounding", () => {
  const b = bill({
    people,
    payerId: "a",
    items: [{ id: "x", name: "X", qty: 1, lineTotal: 1000 }],
    claims: { x: { a: 1, d: 1, r: 1 } },
  });
  const r = computeSplit(b);
  const sum = r.people.reduce((s, p) => s + p.rounded, 0);
  assert.equal(sum, 1000);
  assert.equal(r.people.find((p) => p.personId === "d")!.rounded, 333);
  assert.equal(r.people.find((p) => p.personId === "a")!.rounded, 334);
});
