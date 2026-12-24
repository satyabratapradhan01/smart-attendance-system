---
last_mapped_commit: f93ce72821677cb0ab272f5558fdbaf1724ea235
last_mapped_at: 2026-12-25
---
# External Integrations

**Analysis Date:** 2026-12-25

## APIs & External Services

**Current Runtime Integrations:**
- None actively connected in `backend/src/` or `frontend/src/`.
- `frontend/src/App.tsx` contains default Vite starter links to `vite.dev`, `react.dev`, and Vite community channels only.

**Real-Time Transport (Prepared via Dependency):**
- Socket.IO (`socket.io` `^4.8.4` in `backend/package.json`) - Installed for real-time attendance/QR updates; no server initialization or event handlers exist in `backend/src/` yet.

## Data Storage

**Databases:**
- MongoDB (Prepared via Dependency)
  - Connection: Not yet referenced in `backend/src/` (`backend/.env` is present for local environment config).
  - Client: `mongoose` `^9.13.6` installed in `backend/package.json`; no models or `mongoose.connect()` calls exist in `backend/src/` yet.

**File Storage:**
- Not detected (no cloud object storage SDKs or local upload middleware configured).

**Caching:**
- None (no Redis or in-memory cache packages installed).

## Authentication & Identity

**Auth Provider:**
- Custom JWT + password hashing (Prepared via Dependencies)
  - Implementation: `jsonwebtoken` `^9.0.3`, `bcryptjs` `^3.0.3`, and `cookie-parser` `^1.4.7` are installed in `backend/package.json`, and `backend/src/app.ts` enables `cors({ origin: process.env.CLIENT_URL, credentials: true })` for credentialed requests/cookies. No auth routes, middleware, or token handlers are implemented in `backend/src/` yet.

## Monitoring & Observability

**Error Tracking:**
- None (no Sentry, Datadog, or APM SDKs installed).

**Logs:**
- Standard output (`console.log`) in `backend/src/server.ts`.
- Health check endpoint: `GET /api/health` in `backend/src/app.ts` returns `{ success: true, message: "Backend is running!" }` (with `docs/superpowers/plans/2026-12-25-backend-health-check.md` detailing a planned liveness payload update).

## CI/CD & Deployment

**Hosting:**
- Not configured (no `Dockerfile`, `docker-compose.yml`, `vercel.json`, `render.yaml`, or platform manifests present).

**CI Pipeline:**
- None (no `.github/workflows/` or CI config files present).

## Environment Configuration

**Required env vars:**
- `CLIENT_URL` - Consumed by `cors` middleware in `backend/src/app.ts` to allow credentialed browser requests from the frontend origin.
- `PORT` - Referenced in commented-out listener block in `backend/src/server.ts` (defaults to `5000`).

**Secrets location:**
- `backend/.env` file present (gitignored in `backend/.gitignore`; contents not read).
- No `.env.example` template exists in either `backend/` or `frontend/`.

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

---

*Integration audit: 2026-12-25*
