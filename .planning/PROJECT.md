# QR-Based Smart Attendance System

## What This Is

A full-stack web application for university/classroom attendance tracking built on an Express + TypeScript + Mongoose backend and a React + Vite + TypeScript frontend. Teachers/admins manage courses, open live attendance sessions, and project rotating time-limited QR codes; enrolled students scan active codes from their devices to mark attendance once per session, with real-time Socket.IO updates and CSV reporting.

## Core Value

Teachers can run tamper-resistant, time-limited QR attendance sessions and see accurate real-time student check-ins without screenshot sharing or duplicate scans.

## Requirements

### Validated

- ✓ Express v5 TypeScript backend shell with `helmet`, `cors`, `express.json()`, and `GET /api/health` route — existing (`backend/src/app.ts`)
- ✓ React 19 + Vite 8 TypeScript SPA entrypoint and build setup — existing (`frontend/src/main.tsx`, `frontend/vite.config.ts`)
- ✓ Core backend packages installed (`mongoose`, `socket.io`, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `express-rate-limit`, `zod`, `dotenv`) — existing (`backend/package.json`)

### Active

- [ ] Restore `backend/src/server.ts` HTTP listener on port 5000 (`dotenv` + `app.listen`) and connect `frontend` via Vite `/api` proxy to `GET /api/health`
- [ ] Email/password authentication with `bcryptjs` and HTTP-only JWT cookies (`jsonwebtoken`, `cookie-parser`) supporting Teacher/Admin and Student roles (RBAC)
- [ ] Course/class management with teacher-generated join codes and student self-enrollment
- [ ] Attendance session lifecycle with dynamic, auto-rotating, time-limited QR tokens (rejecting expired tokens and preventing screenshot sharing)
- [ ] Student in-browser QR scanning to mark attendance with single-scan-per-session deduplication and enrollment verification
- [ ] Real-time teacher session attendance feed via Socket.IO, student attendance history, basic summary stats, and CSV export

### Out of Scope

- Google OAuth login — email/password JWT cookie authentication is sufficient for v1 (`.env` placeholders kept unused for future extension)
- Browser geolocation / campus radius or device/IP fingerprinting — rotating QR tokens + single-scan-per-session + enrollment check cover v1 anti-proxy needs reliably across devices
- Extra paid third-party services — self-contained stack using MongoDB via Mongoose only

## Context

- Existing monorepo contains independent `backend/` (`"type": "module"`, `NodeNext` ESM, strict TypeScript) and `frontend/` (React 19 + Vite 8) packages with no root workspace manager.
- `backend/src/app.ts` reads `process.env.CLIENT_URL` at module load; `backend/src/server.ts` currently has its `dotenv.config()` and `app.listen` commented out behind a placeholder script, so `import "dotenv/config"` must run before `app` evaluation.
- Codebase map exists in `.planning/codebase/` documenting stack, architecture, conventions, testing gaps (no test runner wired yet), integrations, and concerns.

## Constraints

- **Architecture**: Keep MVC directory structure in `backend/src/` (models, controllers, routes, middleware, services/utils) — clean separation on existing Express app
- **Database**: MongoDB via Mongoose only — no extra paid third-party services
- **Security & Secrets**: Manage secrets in `backend/.env`; enforce JWT cookie auth, Zod validation, and rate limiting on auth/scan endpoints
- **TypeScript / ESM**: Backend uses `"module": "nodenext"` and `strict: true` (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`), requiring `.js` relative import specifiers and `import type`

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Course join-code enrollment | Fast self-service onboarding for students without manual admin roster imports | — Pending |
| Rotating QR + 1-scan-per-session guard | Prevents screenshot sharing and duplicates without fragile GPS/device fingerprinting | — Pending |
| Email/password + HTTP-only JWT cookies only for v1 | Uses installed `bcryptjs`/`jsonwebtoken`/`cookie-parser` without OAuth setup overhead | — Pending |
| Socket.IO live feed + CSV export | Leverages installed `socket.io` for live classroom monitoring plus portable attendance exports | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-25 after initialization*
