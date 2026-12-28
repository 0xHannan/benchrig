# BenchRig Full-Stack

Hardware diagnostics, community forum, support ticketing, knowledge base, and network speed-testing platform built with **React 19 + Vite**, **NestJS + TypeORM**, **PostgreSQL 16**, and **Nginx**.

---

## Architecture Overview

| Layer | Technology | Port |
| --- | --- | --- |
| Frontend + Reverse Proxy | React 19, React Router v7, Vite, Nginx, PWA Service Worker | `80` (Docker) / `5173` (Dev) |
| Backend API | NestJS, TypeORM, JWT (`passport-jwt`), `bcrypt`, Helmet, Throttler | `3000` |
| Database | PostgreSQL 16 (`postgres:16-alpine`) + TypeORM Migrations (8 entities) | `5432` |
| Edge Speed Test (Optional) | Cloudflare Worker (`cloudflare-worker/`) | — |

---

## Diagnostic Routes

| Route | Suite |
| --- | --- |
| `/network` | Speed test (incompressible ramped downloads & `XHR.upload.onprogress` uploads), latency/jitter, server map & auto-select nearest, DNS timing, VPN/proxy heuristic |
| `/mouse` | Click/CPS test, polling rate, signed DPI estimation (left/right direction check), jitter |
| `/keyboard` | WPM/accuracy, rollover, `keyup → keydown` key chatter detection, key polling rate, special & media keys |
| `/audio` | Mic loopback, chirp cross-correlation echo latency, channel balance, device switching (`setSinkId`), mobile quick test |
| `/monitor` | Refresh rate (incl. 90 Hz), dead pixel, color gamut (sRGB/P3/HDR), multi-monitor (`getScreenDetails`), visual ghosting/transition checks |
| `/compute` | WebGPU WGSL compute shader benchmark (WebGL2 fallback with separated scales), barrier-synced CPU single/multi workers, DRAM-sized memory bandwidth, persistent-worker thermal stability decay curve, CV% variance badges |
| `/peripherals` | Multi-touch/trackpad pressure & gestures, gamepad drift/72-bin circularity/rumble, WebUSB / Web Serial / Web MIDI |
| `/storage` | Batched OPFS (IndexedDB fallback) sequential & random 4 KB IOPS benchmark, storage quota & persistence |
| `/sensors` | Battery status, accelerometer/gyroscope motion, vibration presets, camera FPS & capabilities |
| `/system` | Browser fingerprint hash, installed fonts, clock drift vs `/api/network/time`, clipboard/permissions, extension heuristics, Browser Capability Matrix tab |

### PWA Offline Mode

- **PWA Offline Mode**: Production builds register `frontend/public/service-worker.js` with app-shell + cache-first static asset caching and network-first `/api/*` handling.

---

## Dropped Features

To keep diagnostics honest and avoid fabricated metrics, the following browser-impossible features were intentionally **not** implemented (browsers cannot expose them without native OS drivers or external hardware):

- **Bluetooth paired-device enumeration & RSSI** (Web Bluetooth only allows user-selected active BLE GATT connections, not listing paired devices or signal strength)
- **Touchpad firmware palm rejection testing** (handled below the browser in OS/HID firmware)
- **Hardware-meter display GtG ms & calibrated Delta-E color accuracy** (requires an external colorimeter/photodiode; visual checks are labeled honestly)
- **True battery wattage, mA, and cell voltage** (`navigator.getBattery()` only exposes percentage, charging state, and estimated charge/discharge time)

Additionally, the following feature was intentionally dropped per user request:

- **Compile Report** (`/report`, `/api/reports`, `diagnostic_reports` entity, IndexedDB report history, and CSV/Markdown/JSON/Print report export)

---

## Security Hardening

- **HTTP Headers & Rate Limiting**: `helmet()` enabled globally; `@nestjs/throttler` enforced globally (`120/min`) with stricter limits on `auth/register` (`10/min`) and `auth/login` (`15/min`).
- **Token Revocation**: `tokenVersion` on `users` embedded in JWTs and validated on every request; incremented on `logout` and `changePassword`.
- **Fail-Fast Production Env**: Rejects missing/default/short `<32` char `JWT_SECRET` and missing `CORS_ORIGIN` in production.
- **Streaming Upload Endpoint**: `POST /api/network/up` stream-drains request bodies in O(1) memory with a 55 MiB cap (`413 Payload Too Large`); Nginx restricts default `client_max_body_size` to `2M` and scopes `55M` with `proxy_request_buffering off` to `/api/network/up`.
- **SSRF Proxy Removal**: Removed the open `/proxy?url=...` endpoint from `cloudflare-worker/speedtest-worker.js` and added a streaming 55 MiB cap on `/up`.
- **Calibrated Incompressible Speed Tests**: Download/upload payloads use `crypto.randomBytes`/`crypto.getRandomValues` with `Content-Encoding: identity`.
- **Container & DB Hardening**: Backend runs as non-root `USER node`; both `backend` and `frontend` set `security_opt: ["no-new-privileges:true"]` with healthchecks; `DB_SYNCHRONIZE` defaults to `false` in production; `render.yaml` enables `DB_SSL`.
- **Nginx CSP & Permissions-Policy**: `frontend/nginx.conf` sets `Content-Security-Policy` (allowing self, inline SVG/styles/scripts, Canvas/WebGL/WebGPU/Wasm, Blob Web Workers, OpenStreetMap tiles, and Cloudflare DoH/speedtest endpoints), `Permissions-Policy` scoped to diagnostic hardware APIs, `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy` across all served locations.

---

## Demo Accounts (Seeded Automatically)

When `AUTO_SEED=true` (default in Docker and `.env.example`) or after running `npm run seed`, the following accounts are available:

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@benchrig.dev` | `Admin123!` |
| **Standard User** | `user@benchrig.dev` | `User123!` |

---

## Option 1: Docker Compose (Recommended Full-Stack Setup)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Docker Compose v2)

### Steps
1. Clone the repository and enter `benchrig-fullstack`:
   ```bash
   cd benchrig-fullstack
   ```
2. (Optional) Copy `.env.example` to `.env` and customize secrets:
   ```bash
   cp .env.example .env
   ```
3. Build and start PostgreSQL, NestJS backend, and Nginx frontend:
   ```bash
   docker compose up -d --build
   ```
4. Verify all services are healthy:
   ```bash
   docker compose ps
   ```
   Wait until `benchrig-backend` reports `healthy` (or check `http://localhost/api/health`).
5. Open the application:
   - **Web App:** `http://localhost`
   - **API Health:** `http://localhost/api/health`
6. Stop containers when finished:
   ```bash
   docker compose down
   ```
   *(Add `-v` to `docker compose down -v` if you want to reset the PostgreSQL volume.)*

---

## Option 2: Local Development Setup (CS-301L Step-by-Step)

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **Docker** (for PostgreSQL via `docker-compose.dev.yml`) or a local **PostgreSQL 16** instance

### 1. Environment Configuration
Copy `.env.example` to `.env` at the repository root (and `backend/.env` if running backend commands directly):
```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

### 2. Start PostgreSQL
Using Docker for the database only:
```bash
docker compose -f docker-compose.dev.yml up -d
```

### 3. Install, Migrate, Seed, and Run the Backend
```bash
cd backend
npm install
npm run migration:run # Apply TypeORM schema migrations
npm run seed          # Idempotent seed: creates demo accounts + sample data
npm run start:dev     # Starts NestJS on http://localhost:3000 with /api prefix
```
*(Use `npm run migration:revert` to roll back the latest migration.)*
> On Windows PowerShell, use `npm.cmd` if execution policy restricts `npm.ps1`.

### 4. Install and Run the Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev           # Starts Vite dev server on http://localhost:5173
```

---

## Running Automated Tests & Linting

### Cloudflare Worker Syntax Check
```bash
node --check cloudflare-worker/speedtest-worker.js
```

### Backend (ESLint, TypeScript Build, Jest Unit & E2E Tests)
```bash
cd backend
npm run lint
npm run build
npm test
npm run test:e2e
```

### Frontend (ESLint, Vite Production Build, Vitest Unit Tests)
```bash
cd frontend
npm run lint
npm run build
npm test
```

---

## Postman & Newman API Test Suite

The `postman/` directory contains an automated 18+ assertion collection covering health checks, registration/login validation, JWT protection, RBAC (`403` for non-admin audit access), Forum CRUD, multi-entity Support Ticket workflow (`in_progress` -> staff reply -> `resolved`), Solution Articles, and Audit Log verification (including secret redaction checks).

### Run in Postman GUI
1. Import `postman/BenchRig.postman_collection.json`.
2. Import `postman/BenchRig.local.postman_environment.json` and select **BenchRig Local**.
3. Ensure `baseUrl` is `http://localhost` (Docker) or `http://localhost:3000` (local backend).
4. Click **Run collection** to execute all requests and assertions in order.

### Run via Newman CLI
```bash
npx newman run postman/BenchRig.postman_collection.json -e postman/BenchRig.local.postman_environment.json
```
*(If running against local backend without Docker Nginx, pass `--env-var "baseUrl=http://localhost:3000"`.)*

---

## CI/CD & Deployment

- **GitHub Actions (`.github/workflows/ci.yml`):** Runs backend lint/build/unit & E2E tests, frontend lint/build/Vitest unit tests, Cloudflare Worker syntax check (`node --check cloudflare-worker/speedtest-worker.js`), advisory `npm audit --omit=dev --audit-level=high` checks for both backend and frontend (`continue-on-error: true`), and `docker compose build` on pushes and pull requests to `main`/`master`.
- **Render (`render.yaml`):** Blueprint for deploying PostgreSQL + NestJS API (`/api/health` healthcheck).
- **Vercel (`frontend/vercel.json`):** SPA rewrite configuration for deploying the Vite frontend.
- **Cloudflare Worker (`cloudflare-worker/`):** Optional edge speed-test worker (`/down`, `/up`, `/ping`, `/meta`, `/time`). See `cloudflare-worker/README.md` for `wrangler deploy` instructions.
