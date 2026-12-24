---
last_mapped_commit: f93ce72821677cb0ab272f5558fdbaf1724ea235
last_mapped_at: 2026-12-25
---
# Codebase Concerns

**Analysis Date:** 2026-12-25

## Tech Debt

**Disabled Backend Entrypoint & Stale Build Artifacts:**
- Issue: `backend/src/server.ts` has the `dotenv` and `app.listen(...)` startup logic commented out and replaced with a scratch stub (`let a : string = "satya"; console.log("HELLO " + a);`). Meanwhile, `backend/dist/server.js` still holds a stale build from `2026-12-22` with the original `app.listen` code.
- Files: `backend/src/server.ts`, `backend/dist/server.js`
- Impact: Running `npm run dev` (`tsx watch src/server.ts`) prints `HELLO satya` and exits instead of starting the HTTP server; running `npm run build` (`tsc`) will overwrite `backend/dist/server.js` with the non-functional stub and break `npm start` (`node dist/server.js`).
- Fix approach: Restore `import "dotenv/config";`, `app` import, and `app.listen(PORT, ...)` in `backend/src/server.ts`, then re-run `npm run build` in `backend/` so `backend/dist/` matches `backend/src/`.

**Duplicate TypeScript Configuration in `backend/package.json`:**
- Issue: `backend/package.json` embeds a `"compilerOptions"`, `"include"`, and `"exclude"` block (lines 37–55) alongside `backend/tsconfig.json`, and the two configurations diverge (`backend/package.json` specifies `"target": "ES2022"` and `"exclude": ["node_modules", "dist", "tests"]`, while `backend/tsconfig.json` specifies `"target": "esnext"`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`, `"verbatimModuleSyntax": true`, and omits `"exclude"`).
- Files: `backend/package.json`, `backend/tsconfig.json`
- Impact: `tsc` ignores the settings inside `backend/package.json` when `backend/tsconfig.json` is present, misleading maintainers into thinking `tests/` is excluded or `ES2022` is targeted. Adding `backend/tests/*.test.ts` (as outlined in `docs/superpowers/plans/2026-12-25-backend-health-check.md`) will trigger `rootDir: "./src"` compilation errors until `"exclude"` is added to `backend/tsconfig.json`.
- Fix approach: Remove `"compilerOptions"`, `"include"`, and `"exclude"` from `backend/package.json` and add `"exclude": ["node_modules", "dist", "tests"]` to `backend/tsconfig.json`.

**Unmodified Frontend Starter Boilerplate:**
- Issue: The frontend consists entirely of the default Vite + React template (`Get started`, counter button, Vite/React documentation links, and generic `<title>frontend</title>`).
- Files: `frontend/src/App.tsx`, `frontend/src/App.css`, `frontend/src/index.css`, `frontend/index.html`
- Impact: No application routes, layouts, QR scanner/generator views, or backend health/API wiring exist.
- Fix approach: Replace template markup/styles with the attendance system shell, routing, and API client layer, and set the document `<title>` in `frontend/index.html`.

**Untracked & Empty Planning Documents in `docs/`:**
- Issue: `docs/superpowers/specs/2026-12-25-backend-health-check-design.md` is an empty file (0 bytes), and `docs/superpowers/plans/2026-12-25-backend-health-check.md` contains unexecuted tasks (`[ ]`) referencing that empty spec; the entire `docs/` directory is untracked in git.
- Files: `docs/superpowers/specs/2026-12-25-backend-health-check-design.md`, `docs/superpowers/plans/2026-12-25-backend-health-check.md`
- Impact: Reviewers or automated workflows expecting a populated design spec find a blank file.
- Fix approach: Populate `docs/superpowers/specs/2026-12-25-backend-health-check-design.md` or remove it if superseded, and track finalized specs/plans cleanly.

## Known Bugs

**ESM Import Hoisting Causes `process.env.CLIENT_URL` to Be `undefined` at Startup:**
- Symptoms: `cors({ origin: process.env.CLIENT_URL, credentials: true })` in `backend/src/app.ts` evaluates `process.env.CLIENT_URL` at module load time before `dotenv.config()` runs in `backend/src/server.ts` (both in the commented-out code in `backend/src/server.ts` and in the proposed Task 3 code in `docs/superpowers/plans/2026-12-25-backend-health-check.md`).
- Files: `backend/src/app.ts`, `backend/src/server.ts`, `docs/superpowers/plans/2026-12-25-backend-health-check.md`
- Trigger: In ES modules (`"type": "module"` in `backend/package.json`), static `import app from "./app.js"` executes the entire module body of `backend/src/app.ts` before `dotenv.config()` is invoked in `backend/src/server.ts`. Unless `CLIENT_URL` is already exported in the OS environment, `process.env.CLIENT_URL` is `undefined` when `cors(...)` is initialized.
- Workaround: Use side-effect import `import "dotenv/config";` as the very first line of `backend/src/server.ts` (or `node --env-file=.env`), and validate required environment variables via a dedicated config module (e.g., `backend/src/config/env.ts`) before constructing the Express app.

**Backend Server Does Not Start (`npm run dev` Exits Immediately):**
- Symptoms: Running `npm run dev` (`tsx watch src/server.ts`) prints `HELLO satya` and terminates without binding to any port.
- Files: `backend/src/server.ts`
- Trigger: Executing `npm run dev` in `backend/`.
- Workaround: None in source until `backend/src/server.ts` is restored (or running the stale `backend/dist/server.js` via `npm start`).

## Security Considerations

**CORS Misconfiguration Risk When `CLIENT_URL` Is Unset:**
- Risk: `backend/src/app.ts` passes `origin: process.env.CLIENT_URL` with `credentials: true` directly to `cors(...)` without startup validation. When `process.env.CLIENT_URL` is `undefined` (due to missing `.env` or ESM import hoisting), `cors` falls back to permissive `*` origin behavior or fails credentialed browser preflight checks.
- Files: `backend/src/app.ts`
- Current mitigation: `helmet()` is registered before `cors(...)` in `backend/src/app.ts`.
- Recommendations: Fail fast at startup using `zod` (already installed in `backend/package.json`) if `CLIENT_URL` is missing or malformed, or pass an explicit allowlist array/validator function to `cors`.

**Unwired Security Middleware & Missing Request Guardrails:**
- Risk: `express-rate-limit` and `cookie-parser` are installed in `backend/package.json` but not mounted in `backend/src/app.ts`. `express.json()` has no explicit size limit or malformed-JSON error handler, and there is no global Express error-handling middleware or 404 handler.
- Files: `backend/src/app.ts`, `backend/package.json`
- Current mitigation: `helmet()` sets default security headers; `express.json()` defaults to `100kb`.
- Recommendations: Configure `express.json({ limit: "16kb" })` (or appropriate limit), mount `express-rate-limit` on `/api` routes, add a JSON 404 handler and centralized error middleware that hides stack traces when `NODE_ENV === "production"`, and validate all inputs with `zod`.

**Missing Environment Template & Incomplete `.gitignore` Coverage:**
- Risk: `backend/.env` exists on disk (gitignored via `backend/.gitignore`), but there is no `.env.example` documenting expected keys, no root `.gitignore`, and `frontend/.gitignore` only ignores `*.local` (not `.env` or `.env.*`). `backend/.gitignore` also omits `*.log` and `coverage/`.
- Files: `backend/.gitignore`, `frontend/.gitignore`
- Current mitigation: `backend/.gitignore` ignores `node_modules`, `dist`, and `.env`.
- Recommendations: Add a root `.gitignore` covering `.env`, `.env.*`, `!.env.example`, `*.log`, `coverage/`, `.DS_Store`, and editor files; add `backend/.env.example` and `frontend/.env.example` with placeholder keys only.

## Performance Bottlenecks

**No Caching, Compression, or Query Pagination Layer Yet:**
- Problem: Not yet observable under load because only `GET /api/health` is implemented, and `mongoose` / `socket.io` are unused.
- Files: `backend/src/app.ts`, `backend/package.json`
- Cause: Application business logic and database queries have not been written yet.
- Improvement path: When implementing attendance/session endpoints, enforce indexed MongoDB queries (e.g., compound index on `{ sessionId, studentId }` for duplicate-scan prevention), cursor/page limits on list endpoints, and Socket.IO room scoping per active session rather than global broadcasts.

## Fragile Areas

**Backend TypeScript Compilation & Runtime Boundary:**
- Files: `backend/tsconfig.json`, `backend/package.json`, `backend/src/server.ts`, `backend/src/app.ts`
- Why fragile: `backend/tsconfig.json` uses strict ESM settings (`"module": "nodenext"`, `"verbatimModuleSyntax": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`) plus JSONC comments/trailing comma, while `backend/package.json` defines conflicting `compilerOptions` and `exclude` rules. Additionally, `backend/dist/` is stale relative to `backend/src/`.
- Safe modification: Always run `npm run type-check; if ($LASTEXITCODE -eq 0) { npm run build }` in `backend/` after editing `backend/src/` or `backend/tsconfig.json`, and keep `backend/tsconfig.json` as the single source of truth for TypeScript settings.
- Test coverage: Zero automated tests currently verify `backend/src/app.ts` or `backend/src/server.ts`.

**Frontend-to-Backend Dev Connectivity & Type-Checking Strictness:**
- Files: `frontend/vite.config.ts`, `frontend/eslint.config.js`, `frontend/tsconfig.app.json`
- Why fragile: `frontend/vite.config.ts` has no `server.proxy` entry for `/api`, so browser calls to the backend will require explicit `VITE_API_URL` and matching `CLIENT_URL` CORS configuration. `frontend/eslint.config.js` uses `tseslint.configs.recommended` without type-aware rules (`recommendedTypeChecked`), and `frontend/tsconfig.app.json` does not set `"strict": true` explicitly (relying on individual flags `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `noFallthroughCasesInSwitch`).
- Safe modification: Add `"strict": true` to `frontend/tsconfig.app.json`, configure a `/api` proxy in `frontend/vite.config.ts` for local development, and consider enabling type-aware ESLint rules as noted in `frontend/README.md`.
- Test coverage: No frontend unit, component, or E2E tests exist.

## Scaling Limits

**Single-Process In-Memory Assumptions & Socket.IO Readiness:**
- Current capacity: Single Node.js v22 process serving one static `GET /api/health` route.
- Limit: `socket.io` (`^4.8.4`) and `express-rate-limit` (`^8.7.6`) both default to in-memory stores. Running multiple backend instances or cluster workers without an external adapter/store (e.g., Redis adapter for Socket.IO and Redis store for rate limiting) will break cross-instance real-time QR rotation events and per-IP rate limits.
- Scaling path: Keep Socket.IO room/namespace boundaries stateless via a Redis adapter and store rate-limit/QR-token state in a shared store before horizontal scaling.

## Dependencies at Risk

**Large Unused Dependency Footprint Installed Up Front:**
- Package: `bcryptjs` (`^3.0.3`), `@types/bcryptjs` (`^2.4.6`), `cookie-parser` (`^1.4.7`), `@types/cookie-parser` (`^1.4.10`), `express-rate-limit` (`^8.7.6`), `jsonwebtoken` (`^9.0.3`), `@types/jsonwebtoken` (`^9.0.10`), `mongoose` (`^9.13.6`), `socket.io` (`^4.8.4`), `zod` (`^4.6.7`), `dotenv` (`^18.0.10`) in `backend/package.json`.
- Risk: None of these 9 runtime dependencies (or 3 matching `@types/*` packages) are imported in active code (`backend/src/app.ts`, `backend/src/server.ts`). Cutting-edge major versions (`typescript ^7.1.2` in `backend/package.json`, `typescript ~6.0.3` and `vite ^8.4.5` and `eslint ^10.17.0` in `frontend/package.json`, `express ^5.3.0`, `zod ^4.6.7`, `mongoose ^9.13.6`) may introduce breaking API changes or third-party `@types/*` incompatibilities once implemented (for example, `bcryptjs` v3 vs `@types/bcryptjs` v2.4.6, or Express v5 async error behavior vs `@types/express` v5.0.6).
- Impact: Unused dependencies inflate install/audit surface; mismatched type definitions or Express 5 / Zod 4 API differences can cause subtle runtime or compile issues when features are built.
- Migration plan: Verify `bcryptjs` v3 built-in types vs `@types/bcryptjs` before writing auth code, validate `zod` v4 APIs (`z.object`, error formatting) against documentation, and audit unused packages if any are replaced.

## Missing Critical Features

**Core QR Smart Attendance Domain (Not Yet Implemented):**
- Problem: All domain features implied by the repository (`QR-BASED SMART ATTENDANCE SYSTEM`) are absent:
  - Database connection and Mongoose schemas/models (`User`, `Course`/`Session`, `AttendanceRecord`, rotating QR tokens) — `mongoose` is unused.
  - Authentication, password hashing, JWT issuance/refresh, and RBAC (admin/faculty/student) — `jsonwebtoken`, `bcryptjs`, `cookie-parser` are unused.
  - Real-time dynamic/expiring QR code generation & broadcast — `socket.io` is unused and no QR library (e.g., `qrcode`, `html5-qrcode`) is installed in `backend/` or `frontend/`.
  - Anti-proxy / attendance validation (one-time/short-lived signed QR payloads, duplicate-scan prevention, time-window checks, device/geolocation verification).
  - Request validation (`zod`), rate limiting (`express-rate-limit`), and graceful server shutdown (`SIGINT`/`SIGTERM` closing HTTP + DB + Socket.IO).
- Blocks: End-to-end attendance marking, instructor session management, and student check-in workflows.

## Test Coverage Gaps

**Zero Automated Tests Across Backend and Frontend:**
- What's not tested: Everything — `GET /api/health`, server boot/shutdown, CORS configuration, future auth/QR/attendance endpoints, and all React UI components.
- Files: `backend/package.json` (`"test": "echo \"Error: no test specified\" && exit 1"`), `frontend/package.json` (no `"test"` script), `backend/src/app.ts`, `backend/src/server.ts`, `frontend/src/App.tsx`
- Risk: Regressions in Express middleware, ESM environment loading, TypeScript compilation isolation, and API contracts go undetected.
- Priority: High (implement `node:test` via `tsx --test` for backend as specified in `docs/superpowers/plans/2026-12-25-backend-health-check.md`, and add Vitest + React Testing Library for `frontend/`).

**No CI/CD Pipeline or Formatting Enforcement:**
- What's not tested: Automated PR checks for `backend` (`npm run type-check`, `npm run build`, `npm test`) and `frontend` (`npm run lint`, `npm run build`), plus code formatting (no Prettier or Biome config exists).
- Files: Repo root (missing `.github/workflows/`), `backend/package.json`, `frontend/package.json`
- Risk: Broken builds (such as the current `backend/src/server.ts` stub) and style drift can be committed directly to `origin`.
- Priority: Medium

---

*Concerns audit: 2026-12-25*
