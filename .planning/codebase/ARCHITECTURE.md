---
last_mapped_commit: f93ce72821677cb0ab272f5558fdbaf1724ea235
last_mapped_at: 2026-12-25
---
<!-- refreshed: 2026-12-25 -->
# Architecture

**Analysis Date:** 2026-12-25

## System Overview

The project is an early-stage two-tier web application structured as independent `backend/` (Node.js + Express v5 + TypeScript) and `frontend/` (React 19 + Vite + TypeScript) packages with no root workspace manager or shared runtime code.

```text
┌─────────────────────────────────────────────────────────────┐
│                   Client Layer (Vite SPA)                   │
│             React 19 UI + Browser Entry Point               │
│          `frontend/index.html` → `frontend/src/main.tsx`    │
│                    `frontend/src/App.tsx`                   │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / WebSocket (planned)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                  API & Transport Layer                      │
│          Express v5 App (`backend/src/app.ts`)              │
│   Security (`helmet`, `cors`) + JSON parser + `/api/health` │
├─────────────────────────────────────────────────────────────┤
│                  Server Bootstrap Layer                     │
│             Process Entry (`backend/src/server.ts`)         │
│         [Currently stubbed; `app.listen` commented out]     │
└──────────────────────────────┬──────────────────────────────┘
                               │ (Dependencies installed,
                               ▼  not yet wired in `src/`)
┌─────────────────────────────────────────────────────────────┐
│               External / Persistence Layer                  │
│   MongoDB via `mongoose` · Realtime via `socket.io`         │
│   Auth via `jsonwebtoken` + `bcryptjs` · Validation: `zod`  │
└─────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Express App Factory | Configures `helmet`, `cors`, JSON body parsing, and HTTP routes (`/api/health`) | `backend/src/app.ts` |
| Backend Process Entrypoint | Intended to load `.env` via `dotenv` and bind HTTP server (`app.listen`); currently contains a placeholder script | `backend/src/server.ts` |
| Frontend DOM Entrypoint | Mounts React `StrictMode` root into `#root` | `frontend/src/main.tsx` |
| Root UI Component | Renders starter Vite/React template UI and local `useState` counter | `frontend/src/App.tsx` |
| HTML Document Shell | Declares `#root` mount node and loads `/src/main.tsx` as an ES module | `frontend/index.html` |
| Vite Dev/Build Config | Configures `@vitejs/plugin-react` and `@vitejs/devtools` (`serve` only) | `frontend/vite.config.ts` |

## Pattern Overview

**Overall:** Decoupled Client–Server Monorepo (Split SPA + REST/WebSocket API)

**Key Characteristics:**
- **App/Server Separation:** `backend/src/app.ts` builds and exports the configured `express` instance without calling `.listen()`, decoupling request handling from process/port lifecycle in `backend/src/server.ts`.
- **Dual Independent TypeScript Packages:** `backend/` compiles ESM JavaScript to `backend/dist/` via `tsc` (`NodeNext`), while `frontend/` uses Vite (`bundler` module resolution with `noEmit: true`) for dev bundling and production builds.
- **Scaffolding Stage:** Core security/transport/persistence dependencies (`mongoose`, `socket.io`, `jsonwebtoken`, `bcryptjs`, `express-rate-limit`, `cookie-parser`, `zod`) are declared in `backend/package.json`, while only the Express middleware shell and `GET /api/health` route are implemented in `backend/src/app.ts`.

## Layers

**Frontend Presentation Layer:**
- Purpose: Renders the browser SPA and manages client-side UI state.
- Location: `frontend/src/`
- Contains: React components (`frontend/src/App.tsx`), stylesheets (`frontend/src/index.css`, `frontend/src/App.css`), static assets (`frontend/src/assets/`), and DOM mount (`frontend/src/main.tsx`).
- Depends on: `react`, `react-dom`, browser DOM APIs.
- Used by: End-user browsers via `frontend/index.html`.

**Backend HTTP Application Layer:**
- Purpose: Configures global Express middleware and registers API endpoints.
- Location: `backend/src/app.ts`
- Contains: `helmet()`, `cors(...)`, `express.json()`, and `GET /api/health`.
- Depends on: `express`, `cors`, `helmet`, `process.env.CLIENT_URL`.
- Used by: `backend/src/server.ts` (intended) and future integration tests.

**Backend Server Bootstrap Layer:**
- Purpose: Loads environment configuration from `backend/.env` and binds the HTTP server to `process.env.PORT`.
- Location: `backend/src/server.ts`
- Contains: Commented `dotenv.config()` + `app.listen(...)` bootstrap and an active placeholder `console.log`.
- Depends on: `backend/src/app.ts`, `dotenv`.
- Used by: `npm run dev` (`tsx watch src/server.ts`) and `npm start` (`node dist/server.js`) in `backend/package.json`.

## Data Flow

### Primary Request Path (Backend Health Check)

1. Client sends HTTP `GET /api/health` to the Express server (`backend/src/app.ts:15`).
2. `helmet()` applies security headers (`backend/src/app.ts:7`).
3. `cors({ origin: process.env.CLIENT_URL, credentials: true })` evaluates cross-origin access (`backend/src/app.ts:8-11`).
4. `express.json()` parses JSON request bodies (`backend/src/app.ts:13`).
5. Route handler returns HTTP `200` with `{ success: true, message: "Backend is running!" }` (`backend/src/app.ts:15-20`).

### Frontend Render Path

1. Browser loads `frontend/index.html` and executes `<script type="module" src="/src/main.tsx">` (`frontend/index.html:10`).
2. `frontend/src/main.tsx` locates `#root` and renders `<StrictMode><App /></StrictMode>` (`frontend/src/main.tsx:6-10`).
3. `frontend/src/App.tsx` manages local counter state via `useState(0)` (`frontend/src/App.tsx:8`); no network requests to `backend/` exist yet.

**State Management:**
- Backend: Stateless HTTP handler only (`backend/src/app.ts`). `mongoose` and `socket.io` are installed in `backend/package.json` for future database and realtime state.
- Frontend: Local component `useState` in `frontend/src/App.tsx`; no global state library or API client configured.

## Key Abstractions

**Express Application Singleton (`app`):**
- Purpose: Encapsulates middleware pipeline and route definitions independently of network socket binding so tests or alternate runtimes can import it directly.
- Examples: `backend/src/app.ts`
- Pattern: Module-level Express instance exported as `default`.

## Entry Points

**Backend Development / Production Entrypoint:**
- Location: `backend/src/server.ts` (compiled to `backend/dist/server.js`)
- Triggers: `npm run dev` (`tsx watch src/server.ts`) or `npm start` (`node dist/server.js`) from `backend/package.json`
- Responsibilities: Load `.env` via `dotenv` and start the HTTP server listening on `process.env.PORT || 5000` (currently commented out in favor of a stub script).

**Frontend Browser Entrypoint:**
- Location: `frontend/index.html` → `frontend/src/main.tsx`
- Triggers: `npm run dev` (`vite`) or static serving of `frontend/dist/` after `npm run build`
- Responsibilities: Bootstraps React 19 root rendering of `frontend/src/App.tsx`.

## Architectural Constraints

- **Threading / Concurrency:** Single-threaded Node.js event loop on the backend; single-threaded browser main thread on the frontend.
- **ESM + `NodeNext` Imports (Backend):** `backend/package.json` declares `"type": "module"` and `backend/tsconfig.json` enforces `"module": "nodenext"` and `"verbatimModuleSyntax": true`. Relative imports inside `backend/src/` must use explicit `.js` specifiers (e.g., `"./app.js"`), and type-only imports must use `import type`.
- **Strict TypeScript Compiler Flags:** `backend/tsconfig.json` enables `strict: true`, `noUncheckedIndexedAccess: true`, and `exactOptionalPropertyTypes: true`. `frontend/tsconfig.app.json` enables `erasableSyntaxOnly: true`, `noUnusedLocals: true`, and `noUnusedParameters: true`.
- **Global / Module-Load Environment State:** `backend/src/app.ts` reads `process.env.CLIENT_URL` eagerly at module evaluation time (`backend/src/app.ts:9`).
- **No Root Orchestration or Proxy:** `backend/` and `frontend/` have separate `package.json` files and `node_modules/`. `frontend/vite.config.ts` does not define a `server.proxy` for `/api` requests.

## Anti-Patterns

### Eager `process.env` Read Before `dotenv.config()` in ESM

**What happens:** `backend/src/app.ts:8-11` reads `process.env.CLIENT_URL` at module top level during `cors(...)` setup, while the commented bootstrap in `backend/src/server.ts:1-4` places `import app from "./app.js"` before `dotenv.config()`.
**Why it's wrong:** In ES modules (`"type": "module"`), static `import` declarations are hoisted and evaluated before module body statements execute. Calling `dotenv.config()` after `import app from "./app.js"` leaves `process.env.CLIENT_URL` undefined when `cors()` captures its `origin` option.
**Do this instead:** Import `import "dotenv/config"` as the very first import in `backend/src/server.ts` (or in a dedicated config module imported before `app.ts`), and avoid relying on top-level `process.env` reads before environment initialization completes.

### Duplicated TypeScript Config Inside `backend/package.json`

**What happens:** `backend/package.json:40-55` contains `"compilerOptions"`, `"include"`, and `"exclude"` properties alongside `backend/tsconfig.json` (which defines different settings such as `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`).
**Why it's wrong:** `tsc` reads `backend/tsconfig.json` rather than `package.json`, creating a misleading stale configuration block that drifts from the real compiler settings.
**Do this instead:** Keep all TypeScript compiler settings exclusively in `backend/tsconfig.json` and remove non-standard `compilerOptions`/`include`/`exclude` fields from `backend/package.json`.

### Stubbed Entrypoint Leaving Server Unrunnable

**What happens:** `backend/src/server.ts:1-13` has the `app.listen` server bootstrap commented out and executes a `"HELLO satya"` log instead.
**Why it's wrong:** Running `npm run dev` or `npm start` exits immediately without opening an HTTP port, breaking local development and API availability.
**Do this instead:** Restore the `dotenv` initialization and `app.listen(PORT, ...)` startup in `backend/src/server.ts` (as specified in `docs/superpowers/plans/2026-12-25-backend-health-check.md`).

## Error Handling

**Strategy:** Default Express error handling only; no custom error classes, async wrappers, or centralized error-handling middleware exist yet in `backend/src/app.ts`.

**Patterns:**
- `backend/src/app.ts` returns synchronous JSON responses (`res.status(200).json({ success: true, ... })`).
- No global Express 4-argument error middleware `(err, req, res, next)` or 404 fallback handler is implemented yet.

## Cross-Cutting Concerns

**Logging:** `console.log` only (`backend/src/server.ts`). No structured logger installed.
**Validation:** `zod` (`^4.6.7`) is installed in `backend/package.json` but not yet wired to request middleware or schemas.
**Authentication:** `jsonwebtoken` (`^9.0.3`), `bcryptjs` (`^3.0.3`), and `cookie-parser` (`^1.4.7`) are installed in `backend/package.json` but not yet implemented.
**Security Middleware:** `helmet()` and `cors()` are active in `backend/src/app.ts`; `express-rate-limit` (`^8.7.6`) is installed in `backend/package.json` but not yet applied.

---

*Architecture analysis: 2026-12-25*
