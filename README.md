# BenchRig Full-Stack

Hardware diagnostics, community forum, support ticketing, knowledge base, and network speed-testing platform built with **React 19 + Vite**, **NestJS + TypeORM**, **PostgreSQL 16**, and **Nginx**.

---

## Architecture Overview

| Layer | Technology | Port |
| --- | --- | --- |
| Frontend + Reverse Proxy | React 19, React Router v7, Vite, Nginx | `80` (Docker) / `5173` (Dev) |
| Backend API | NestJS, TypeORM, JWT (`passport-jwt`), `bcryptjs` | `3000` |
| Database | PostgreSQL 16 (`postgres:16-alpine`) | `5432` |
| Edge Speed Test (Optional) | Cloudflare Worker (`cloudflare-worker/`) | — |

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

### 3. Install, Seed, and Run the Backend
```bash
cd backend
npm install
npm run seed          # Idempotent seed: creates demo accounts + sample data
npm run start:dev     # Starts NestJS on http://localhost:3000 with /api prefix
```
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

### Backend (ESLint, TypeScript Build, Jest)
```bash
cd backend
npm run lint
npm run build
npm test
```

### Frontend (ESLint, Vite Production Build)
```bash
cd frontend
npm run lint
npm run build
```

---

## Postman & Newman API Test Suite

The `postman/` directory contains an automated 18+ assertion collection covering health checks, registration/login validation, JWT protection, RBAC (`403` for non-admin audit access), Forum CRUD, multi-entity Support Ticket workflow (`in_progress` -> staff reply -> `resolved`), Solution Articles, Diagnostic Reports, and Audit Log verification (including secret redaction checks).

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

- **GitHub Actions (`.github/workflows/ci.yml`):** Runs backend lint/build/tests, frontend lint/build, and `docker compose build` on pushes and pull requests to `main`/`master`.
- **Render (`render.yaml`):** Blueprint for deploying PostgreSQL + NestJS API (`/api/health` healthcheck).
- **Vercel (`frontend/vercel.json`):** SPA rewrite configuration for deploying the Vite frontend.
- **Cloudflare Worker (`cloudflare-worker/`):** Optional edge speed-test worker (`/down`, `/up`, `/ping`, `/meta`, `/proxy`). See `cloudflare-worker/README.md` for `wrangler deploy` instructions.
