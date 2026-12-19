// End-to-end check against a running dev server: `npm run dev`, then `npm run smoke`.
// Needs DEV_BYPASS_AUTH=true in .dev.vars. Uses manual bills, so no Gemini call.
const BASE = process.env.BASE ?? "http://localhost:5173";
const WS = BASE.replace(/^http/, "ws");
let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failed++;
};
const post = (path, body, origin = BASE) =>
  fetch(BASE + path, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: body && JSON.stringify(body),
  });
const json = async (p) => (await p).json();

function phone(id, token) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`${WS}/api/bills/${id}/ws`);
    const msgs = [];
    ws.onmessage = (e) => msgs.push(JSON.parse(e.data));
    ws.onopen = () => resolve({ ws, msgs, send: (m) => ws.send(JSON.stringify({ ...m, token })) });
  });
}
const settle = () => new Promise((r) => setTimeout(r, 300));
const lastState = (p) => p.msgs.filter((m) => m.type === "state").at(-1).bill;
const lastPick = (p) => p.msgs.filter((m) => m.type === "pickResult").at(-1);

check((await post("/api/host/bills/manual", undefined, "https://evil.example")).status === 403, "host API rejects other origins");

const { id } = await json(post("/api/host/bills/manual"));
const op = (o) => json(post(`/api/host/bills/${id}/ops`, o));
await op({ type: "addItem", name: "Pizza", qty: 1, lineTotal: 6000 });
await op({ type: "addItem", name: "Beer", qty: 2, lineTotal: 2000 });
await op({ type: "addPerson", name: "Host" });
let bill = await op({ type: "setStatus", status: "open" });
const [pizza, beer] = bill.items.map((i) => i.id);
const host = bill.people[0].id;

const a = await phone(id, "phone-a-000000000000");
const b = await phone(id, "phone-b-000000000000");
a.send({ type: "join", name: "Dana" });
await settle();
const dana = lastPick(a).personId;
check(lastPick(a).ok && lastState(a).payerId === host, "friend joins without becoming the payer");

b.send({ type: "pick", personId: dana });
await settle();
check(lastPick(b).ok === false, "a name linked to one phone is taken for others");

b.send({ type: "pick", personId: host });
a.send({ type: "claim", itemId: pizza, personId: dana, shares: 1 });
b.send({ type: "claim", itemId: beer, personId: host, shares: 1 });
await settle();
check(JSON.stringify(lastState(a).claims) === JSON.stringify(lastState(b).claims), "both phones see the same ticks live");

a.send({ type: "done", personId: dana, done: true });
b.send({ type: "done", personId: host, done: true });
await settle();
check(lastState(a).status === "open", "stays open while an item is unclaimed");
b.send({ type: "claim", itemId: beer, personId: host, shares: 2 });
await settle();
check(lastState(a).status === "locked", "locks itself when everyone is done and all is claimed");

const list = await json(fetch(`${BASE}/api/host/bills`));
const entry = list.find((e) => e.id === id);
check(entry?.toCollect === 6000, "history shows money still to collect");

a.ws.close();
b.ws.close();
if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nAll smoke checks passed");
