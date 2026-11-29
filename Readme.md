<div align="center">

# WareWise

### Catch perishable stock before it expires unsold

**WareWise predicts which units of food, dairy and medicine will still be on the
shelf when their date runs out, while there is still time to sell, move or donate
them.**

**Live demo:** https://warewise-client.onrender.com/

</div>

---

## The problem

Every grocery, pharmacy and small distributor holds stock with a date on it, and
expiry is usually discovered too late, when someone pulls the spoiled carton
off the shelf. By then the only thing left to do is throw it away.

The scale is large. UNEP's *Food Waste Index Report 2024* estimates that
**1.05 billion tonnes of food were wasted in 2022**, about a fifth of all food
available to consumers, and that figure counts only retail, food service and
households. Medicines expire on shelves the same way. Much of it was perfectly
good a week earlier, when a discount, a transfer to a busier branch or a call
to a food bank could still have saved it.

The information needed to see it coming already exists in most shops: *how much
of each delivery is left* and *how fast it sells*. Nobody puts the two together
lot by lot, every day. Spreadsheets and stock systems show what you have. They
don't show **what you are going to lose**.

## What WareWise does about it

**Expiry Rescue** treats every delivery as a dated *lot* and plays it forward.

1. **Sell oldest first.** Shoppers and pickers take the earliest-expiring stock
   first (FEFO, *first-expiry-first-out*), so each lot's demand is whatever the lots
   expiring before it leave behind.
2. **Find the leftovers.** With a daily sales rate *d*, total sales by day *t* can
   never exceed *d × t*. Walking the lots in expiry order gives the units each lot
   will sell before its date, and **the units that will still be there when it
   expires**.
3. **Pick the cheapest rescue that still works:**
   - **Mark down**, if a discount within the cap (50% by default) can lift sales
     enough to clear the lot in time. The discount comes from the sales uplift
     needed and the price sensitivity, rounded up to the next 5%.
   - **Donate or transfer**, if the lot expires within two days or no reasonable
     markdown would clear it. It goes to a food bank, shelter, clinic or another
     branch while it is still safe to use.
   - **Remove**, if it is already past its date. The write-off is recorded too.
4. **Keep the receipt.** Every markdown, donation, transfer and write-off goes into
   a ledger, so a shop can show what it saved and a donation partner can see what
   it received.

The model is deliberately simple and explainable. Every recommendation says *why*
in plain words, for example: "100 units will be left over at today's pace. About
25% off should sell them in time." People decide. WareWise never changes a price
or ships anything on its own.

### A worked example (the demo data)

The demo supplier account holds three perishable products. On a fresh boot (lot
dates are reset relative to server start-up, so the figures drift slightly as the
days count down):

| Lot | Units | Sells / day | Expires in | Will sell | Left over | WareWise says |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Fresh Milk `MLK-0412` | 120 | 40 | 2 days | 80 | **40** | Donate: too close to its date for a markdown to work |
| Fresh Milk `MLK-0417` | 300 | 40 | 7 days | 200 | **100** | **25% off** clears it in time |
| Whole Wheat Bread `BRD-1103` | 70 | 60 | 1 day | 60 | **10** | Donate today |
| Paracetamol `PCM-24A` | 900 | 25 | 30 days | 750 | **150** | **15% off**, a month ahead of the problem |
| Paracetamol `PCM-25C` | 1,000 | 25 | 180 days | 1,000 | 0 | Safe |

The second milk lot is the point. Looked at on its own, 300 cartons with a week to
go and 40 sold a day seems fine. But the older lot takes the first two days of
demand, which leaves only 200 sales for the newer one. Seeing that a week early is
the difference between a 25% markdown and 100 litres in the bin.

---

## Try it

1. Open **https://warewise-client.onrender.com/**. If the first page takes about a
   minute, the free server is waking up. Reload once.
2. Sign in as the demo **supplier**: `johndoe@example.com` / `password123`.
3. Click **Expiry Rescue** on the home page.
4. Read the radar, change a product's sales rate and watch the forecast move,
   track a new delivery, then press **Act** on a lot to mark it down, donate it,
   transfer it or write it off. The ledger and the *rescued so far* figure update
   straight away.

| Who | What they see | Email | Password |
| --- | --- | --- | --- |
| **Supplier** | Expiry Rescue with live demo lots, own products, bookings | `johndoe@example.com` | `password123` |
| **Employee** | Marketplace, ordering, demand forecasts | `janesmith@example.com` | `password456` |

More demo accounts: `michaeljohnson@example.com` / `password789`,
`emilydavis@example.com` / `password101`, `davidwilson@example.com` / `password102`,
`sophiamartinez@example.com` / `password103`, `danielanderson@example.com` /
`password104`. You can also register your own account. Expiry Rescue works on any
product you list.

> These logins are public on purpose. Don't store anything personal in them.

## Who it's for

| Who | What Expiry Rescue changes |
| --- | --- |
| **Grocers and mini-marts** | Dairy, bread and produce get marked down while discounts still sell, instead of binned at closing time. |
| **Pharmacies and clinics** | Short-dated medicine shows up months ahead, in time to sell it, move it to a busier branch or return it. |
| **Distributors and wholesalers** | One screen across every lot, ranked by money at risk, not by product name. |
| **Food banks and NGOs** | A steady, recorded flow of still-usable surplus instead of whatever is left when it is already too late. |

## The rest of WareWise

Expiry Rescue sits on a working marketplace:

- **Marketplace.** Suppliers list products with price, stock and reorder levels.
  Employees browse, book and order.
- **Demand forecasts.** A Python forecasting service charts expected demand for the
  year ahead.
- **Profiles**, with avatars, and light/dark themes.
- **A payments experiment.** A Solidity contract on the Sepolia testnet, kept
  separate from the order flow (see [docs/BLOCKCHAIN_SPEC.md](docs/BLOCKCHAIN_SPEC.md)).

## What's real today, and what isn't yet

**Works end to end:** sign-up and sign-in, marketplace, ordering, profiles, demand
charts, and all of Expiry Rescue: lots, the FEFO risk radar, recommendations,
markdown/donate/transfer/write-off actions and the impact ledger. Expiry Rescue
routes act only as the signed-in user from the verified token.

**Honest limits:**

- **Demand is a flat daily rate.** It comes from the sales rate you enter, or from a
  labelled *estimated* rate (reorder point ÷ 7) when none is recorded. Seasonality,
  weekday patterns and learned rates from real sales history are the next step.
- **Price sensitivity is one assumption** (1.5: 10% off sells 15% more), not
  learned per product.
- **A markdown is a plan.** Its value in the ledger is what it is *expected* to
  recover. Donations, transfers and write-offs are actual stock movements.
- **No donation-partner network yet.** You type the recipient. Matching surplus to
  nearby food banks and notifying them automatically is on the roadmap.
- **Older routes are weaker.** The marketplace routes inherited from the hackathon
  prototype don't enforce ownership yet (see [docs/SECURITY_SPEC.md](docs/SECURITY_SPEC.md)).
- **Free hosting.** The demo database lasts 30 days and the server sleeps when idle.
  Treat it as a prototype.

## Roadmap

1. **Learned demand.** Derive each product's daily rate and weekday pattern from
   recorded sales instead of a typed number.
2. **Partner matching.** Register food banks and clinics with what they accept and
   where they are, and offer each urgent lot to the nearest match.
3. **Alerts.** A morning digest of the lots that need action today.
4. **Learned price sensitivity.** Measure how each markdown actually sold, and tune
   the next one.

---

## How it's built

| Part | Choice |
| --- | --- |
| Web app | React 18, Vite 5, Material UI, Redux Toolkit |
| API | Node.js 22, Express, TypeScript |
| Expiry engine | Dependency-free TypeScript ([`server/src/modules/rescue/engine.ts`](server/src/modules/rescue/engine.ts)), unit-tested |
| Database | PostgreSQL 16 through Prisma (`StockLot`, `RescueAction`, `Product.avgDailySales`) |
| Forecasting | Python 3.12, FastAPI |
| Payments experiment | Solidity, Foundry, wagmi, Sepolia testnet |
| Hosting | Render Blueprint ([`render.yaml`](render.yaml)): app, API, forecasting, database |

```text
browser ──HTTPS──▶ client/ (React)
                       │
                       ▼
                 server/ (Express + TypeScript) ──▶ ml-service/ (FastAPI forecasts)
                 ├─ auth · users · products
                 └─ rescue/  ← lots, FEFO risk engine, rescue ledger
                       │
                       ▼
                 PostgreSQL (Prisma)
```

<details>
<summary><b>For developers:</b> deployment, local setup, configuration, endpoints and tests</summary>

## 🚀 Deployment

One blueprint file — [`render.yaml`](render.yaml) — provisions the whole monorepo
(client, API, forecasting service, Postgres and Key Value) and wires them together:

| Resource | Kind | Root | Health check |
| --- | --- | --- | --- |
| `warewise-client` | Static site (global CDN) | `client/` | – (`/*` rewrites to `/index.html`) |
| `warewise-api` | Node web service, free plan | `server/` | `GET /api/health` |
| `warewise-ml` | Python web service, free plan | `ml-service/` | `GET /health` |
| `warewise-db` | Render Postgres 16, internal-only | – | – |
| `warewise-cache` | Render Key Value (Redis-compatible) | – | – |

To deploy: open the Render dashboard → **New + → Blueprint** → pick this repository
(or a specific branch) and sync. Notes on ports, environment wiring and free-tier
limits live in [docs/DEPLOYMENT_SPEC.md](docs/DEPLOYMENT_SPEC.md).

**Wiring, automatically**

- `DATABASE_URL` ← `fromDatabase` (internal connection string for the database's region)
- `REDIS_URL` ← `fromService` on the Key Value instance (`connectionString`)
- `ML_SERVICE_URL` ← `fromService` on the ML service (`host`); the API adds the scheme
  (secure HTTPS for public hosts, plain HTTP for undotted private addresses)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` ← generated on the first sync, then preserved
- Both services bind `0.0.0.0` and read the port the platform injects (`PORT` for Node,
  `$PORT` for uvicorn), so health checks and zero-downtime deploys behave
- Pushes to `main` redeploy automatically (`autoDeployTrigger: commit`)

**Free-plan reality check 🤍**

- Free web services **spin down after 15 minutes idle** — the next request pays a cold
  start of about a minute.
- Free web services can *send* but not *receive* private-network traffic, so the API
  reaches the ML service over its public address. Upgrade both and switch
  `warewise-ml` to `type: pserv` to use the private address (noted inline in `render.yaml`).
- Free Postgres **expires 30 days after creation** and has no backups or managed pooling.
- Free Key Value is in-memory only and may restart without notice.
- Free instances are perfect for a demo or a review — upgrade before real traffic. 💸

## 🍃 Local development

**You need:** Node.js 22+, npm, Python 3.12+, Docker.

```sh
# 1 · datastores (Postgres 16 + Redis 7)          → make infra-up
docker compose up -d postgres redis

# 2 · dependencies                                → make install
npm install --prefix server
npm install --prefix client

# 3 · the web app                                 → open localhost:5173
npm run dev --prefix client

# 4 · the typed API                               → port 6001
npm run build:typed --prefix server
npm run start:typed --prefix server
#   (npm run dev --prefix server starts the legacy prototype instead; it needs MONGO_URL)

# 5 · the forecasting service                     → port 8000
python -m venv .venv
.venv\Scripts\Activate.ps1              # Windows PowerShell
source .venv/bin/activate               # macOS / Linux
pip install -r ml-service/requirements.txt
python -m uvicorn app.main:app --app-dir ml-service --host 0.0.0.0 --port 8000
```

Copy `.env.example`, `server/.env.example` and `client/.env.example` into local `.env`
files before starting the API. Never commit real passwords, keys or `.env` files. 🔐

## ⚙️ Configuration

| Variable | Service | Notes |
| --- | --- | --- |
| `PORT` | API, ML | Injected by the platform (Render sets it). Locally the API falls back to `API_PORT`. |
| `API_PORT` | API | Local default `6001`. |
| `HOST` | API | Defaults to `0.0.0.0` so containers and health checks can reach it. |
| `DATABASE_URL` | API | Postgres connection string; `fromDatabase` on Render. |
| `REDIS_URL` | API | Redis-compatible URL; `fromService` on Render. |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | API | Required when `NODE_ENV=production`; generated by the Blueprint. |
| `ML_SERVICE_URL` | API | Base URL of the forecasting service; the scheme is inferred when Render omits it. |
| `CORS_ORIGINS` | API | Comma-separated browser origin allowlist. |
| `VITE_API_BASE_URL` | Client | Build-time API origin (`client/src/config/api.js`), defaults to `localhost:6001`. |
| `PYTHON_VERSION` | ML | Fully qualified version required by the Render Python runtime. |

## 🩺 Endpoints

**Typed API** — `server/` (deployed as `warewise-api`; the browser reaches it through
`VITE_API_BASE_URL`):

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | `200` liveness — the Render health check target |
| `GET` | `/health` · `/api/v1/health` | Liveness (plain and versioned) |
| `GET` | `/ready` | Dependency readiness; `503` until Postgres and Redis are configured |
| `GET` | `/metrics` | Prometheus-style plain-text metric |
| `POST` | `/auth/register` · `/auth/login` | Demo registration and sign-in (multipart avatar, JWT) |
| `POST` | `/auth/verify-email` · `/auth/reset-password-security` | Forgot-password flow |
| `GET`·`PATCH` | `/users/:id` | Profile read/update (Bearer token) |
| `GET` | `/products` · `/products/:userId/products` · `/products/:userId/bookedproducts` | Paginated feeds |
| `GET`·`POST`·`PATCH`·`DELETE` | `/products/:productId/…` | Detail, create, booking toggle, delete |
| `GET` | `/assets/*` | Avatars (uploaded bytes or generated initials SVG) |
| `GET` | `/predictMonthly?month&year` | Monthly forecast series (proxies `warewise-ml`, falls back locally) |
| `GET` | `/rescue/radar` | Expiry risk for every lot you own: projected sales, units left over, recommendation |
| `GET` | `/rescue/impact` | Rescue ledger totals and the latest entries |
| `POST` | `/rescue/lots` | Track a dated delivery of one of your products |
| `POST` | `/rescue/lots/:lotId/actions` | Record a markdown, donation, transfer or write-off |
| `PATCH` | `/rescue/products/:productId/demand` | Set the daily sales rate the forecast uses |

**Forecasting service** — `ml-service/` (deployed as `warewise-ml`, private to the API):
`GET /health`, `GET /ready`, `POST /api/v1/forecast`, `POST /api/v1/forecast/batch`,
`GET /api/v1/forecast/{productId}`. Contract: [docs/ML_SPEC.md](docs/ML_SPEC.md).

**Legacy prototype** — `server/index.js` (Mongoose + MongoDB, requires `MONGO_URL`; not
deployed — its route shapes now live on the typed API above).

## 🧪 Quality gates

```sh
make install      # npm install for client + server
make lint         # client eslint — passes with zero warnings
make test         # tsc build + node:test suite (API health checks, rescue auth, FEFO engine)
make build        # vite production build
make infra-up     # docker compose up -d postgres redis
make infra-down   # docker compose down
```

Every pull request should pass install, lint, typecheck, tests and build for the
packages it touches — see [CONTRIBUTING.md](CONTRIBUTING.md). 💅

For a deeper end-to-end run without Docker, `server/scripts/local-smoke.mjs` boots a
throwaway Postgres, applies the Prisma schema, seeds the demo accounts and walks every
route the deployed client uses (login, marketplace, product detail, booking, avatar):

```sh
cd server
npm install --no-save embedded-postgres   # dev-only binaries, never committed
node scripts/local-smoke.mjs
```

## 📚 Documentation

| Doc | What's inside |
| --- | --- |
| [Product overview](docs/PRODUCT_SPEC.md) | The expiry problem, users and workflows |
| [Architecture](docs/ARCHITECTURE.md) | Topology, boundaries and the request path |
| [Database design](docs/DATABASE_SCHEMA.md) | Entities, including stock lots and the rescue ledger |
| [API design](docs/API_SPEC.md) | Endpoints, auth, pagination and error shape |
| [Forecasting](docs/ML_SPEC.md) | Forecast contracts and model expectations |
| [Blockchain](docs/BLOCKCHAIN_SPEC.md) | The payments experiment |
| [Security](docs/SECURITY_SPEC.md) | Auth, secrets, logging and known gaps |
| [Deployment](docs/DEPLOYMENT_SPEC.md) | Environments, Render Blueprint, delivery gates |
| [Implementation status](docs/IMPLEMENTATION_STATUS.md) | What runs and what is planned |

</details>

---

## Contributing and security

Keep changes small and focused, and update the matching file in `docs/` with
tests for new behaviour ([CONTRIBUTING.md](CONTRIBUTING.md)). Report security
issues privately as described in [SECURITY.md](SECURITY.md), never in a public
issue.

<div align="center">

**WareWise.** Sell it, move it or give it away, before it expires.

</div>
