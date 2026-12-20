# splitbill

Snap a restaurant receipt, share one link, and everyone ticks what they had — live, on their own phone. The app works out who owes what, with service and tip split fairly.

Runs entirely on Cloudflare's free tier, with Google Gemini reading the receipts.

### Watch the 30-second promo

<a href="docs/promo.mp4"><img src="docs/promo-cover.jpg" width="270" alt="split. promo video: friends tick what they had, live"></a>

<sub>Click the picture to play the video.</sub>

<p>
  <img src="docs/screenshots/friend-pick.png" width="200" alt="Friend picks their name">
  <img src="docs/screenshots/friend-tick.png" width="200" alt="Friend ticks what they had">
  <img src="docs/screenshots/host-review.png" width="200" alt="Host checks the items Gemini read">
  <img src="docs/screenshots/host-summary.png" width="200" alt="Host sees who owes what">
</p>

## How it works

1. **The host** (only you, behind Cloudflare Access) photographs the receipt. Gemini reads the items, service charge and total; lines it wasn't sure about are highlighted.
2. The host fixes anything wrong, adds themselves as the payer and opens the bill. That gives a link like `https://split.example.com/b/x7k2pm9qra`.
3. **Friends** open the link, pick their name (or add it), and tick what they had. Everyone sees ticks appear live. A name is linked to the phone that picked it, so nobody can tick for someone else.
4. Each friend presses **I'm done**. When everyone is done and nothing is unclaimed, the bill locks itself. The host marks people as paid.

### Split rules (`src/shared/split.ts`)

- Each item costs `lineTotal / max(qty, totalShares)` per share.
  - 1 pizza ticked by 3 people → a third each. If one of them takes 2 shares, they pay half and the other two a quarter each.
  - 4 beers, 3 people take one each → a quarter each, one beer shows as unclaimed.
- Service charge and tip are split **in proportion** to what each person had.
- Amounts are rounded to whole tenge; the payer absorbs the rounding difference.
- Gemini's printed total is only used to warn when the items don't add up.

## Architecture

```
Phone ──photo──▶ Worker /api/host/bills ──▶ Gemini (structured JSON, model fallback)
                        │
                        ├──▶ R2  receipts/<id>     photo + bill-history index (metadata)
                        └──▶ Durable Object <id>   bill state (SQLite), name locks
Friends ◀──WebSocket── Durable Object             full state broadcast on every change
```

- **One Worker** serves the React app as static assets and the API under `/api/*` (Hono).
- **One Durable Object per bill** (`BillRoom`) holds the bill and the WebSockets. It processes one event at a time, so simultaneous ticks can't race, and it hibernates when idle.
- **R2** stores receipt photos. Their metadata doubles as the bill-history index, so there is no database.
- **Cloudflare Access** protects `/host` and `/api/host/*`; the Worker also verifies Access's signed JWT and rejects cross-site requests.

## Project structure

```
src/
  client/                  React app (Vite)
    components/            icons, Avatar, ConnBadge, StatusLabel, BackHome
    lib/                   api client, router, useBill (WebSocket), device token, image resize
    pages/host/            HostHome, Reading, Review, ItemsEditor, Charges, People, Summary
    pages/friend/          FriendBill, Picker, Ticking, ClaimRow, HowItWorks, MyFooter
  worker/                  Cloudflare Worker
    index.ts               Hono app, exports the Durable Object
    routes/                public.ts (friends), host.ts (Access-protected)
    middleware/            access.ts (JWT check), origin.ts (CSRF)
    durable/               bill-room.ts (storage + sockets), bill-ops.ts (all bill rules, pure)
    services/gemini.ts     prompt, response schema, retries and model fallback
    lib/                   bill ids, R2 layout
  shared/                  types and split math used by both sides
test/                      unit tests (node --test)
scripts/smoke.mjs          end-to-end check against the dev server
```

## Run it locally

Requires Node 22.6+.

```bash
npm install
cp .dev.vars.example .dev.vars   # add your Gemini key (free: https://aistudio.google.com/apikey)
npm run dev                      # http://localhost:5173/host
```

`DEV_BYPASS_AUTH=true` in `.dev.vars` skips Cloudflare Access. It only works on `localhost`, so it can't open up production even if set there by mistake.

| Command             | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm test`          | Unit tests for the split math and the bill rules |
| `npm run smoke`     | End-to-end check (needs `npm run dev` running)   |
| `npm run typecheck` | TypeScript for client and worker                 |
| `npm run format`    | Prettier                                         |
| `npm run build`     | Production build                                 |

To try it on your phone on the same Wi-Fi: `npm run dev -- --host`, then open `http://<your-laptop-ip>:5173/host`.

## Deploy your own

### 1. Cloudflare

```bash
npx wrangler login
npx wrangler r2 bucket create splitbill-receipts    # enable R2 in the dashboard first
```

Change the `routes` pattern in `wrangler.jsonc` to your own domain (it must be on your Cloudflare account).

### 2. Cloudflare Access (protects the host pages)

Zero Trust → Access → Applications → **Add a self-hosted application**:

- Destinations: your domain with path `host`, and again with path `api/host`.
- Policy: **Allow** → Include → Emails → your email. Login method: One-time PIN.
- Copy the **Application Audience (AUD) tag**, and your **team domain** from Zero Trust → Settings (`https://<team>.cloudflareaccess.com`).

### 3. Secrets

Secrets are stored in Cloudflare, never in this repo:

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put ACCESS_TEAM_DOMAIN   # https://<team>.cloudflareaccess.com
npx wrangler secret put ACCESS_AUD
```

If the Access secrets are missing, the host API refuses every request (it fails closed).

### 4. Deploy from GitHub Actions

`.github/workflows/ci.yml` checks formatting, types, tests and the build on every push and pull request, and deploys on pushes to `main`.

Add two repository secrets (Settings → Secrets and variables → Actions):

| Secret                  | Where to get it                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare → My Profile → API Tokens → Create token → **Edit Cloudflare Workers** template, limited to your account and zone |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard → Workers & Pages → Account ID (right sidebar)                                                          |

You can still deploy by hand with `npm run deploy`.

## Security notes

- Anyone with a bill link can see that bill (names, amounts, receipt photo) and claim an unlinked name. Links are random 10-character ids (about 50 bits), so they can't be guessed; share them only with the people at the table.
- The host API needs a valid Cloudflare Access login, a valid Access JWT, and a same-origin request.
- Device tokens that link names to phones stay inside the Durable Object and are never sent to other phones.
- On Gemini's free tier, Google may use submitted images to improve its products. Don't photograph anything with card numbers on it.

## Costs

Everything fits in free tiers for personal use: Workers and Durable Objects (free plan — limits make requests fail rather than bill), R2 (10 GB and millions of operations a month free), Cloudflare Access (free up to 50 users) and the Gemini API free tier. R2 is the only service that bills past its free tier, so it's worth setting a billing notification in the Cloudflare dashboard.
