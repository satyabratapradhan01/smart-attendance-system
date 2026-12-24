# Project Research Summary

**Project:** QR-Based Smart Attendance System
**Domain:** Classroom / University Real-Time QR Attendance Web Application (Express v5 + TypeScript ESM + Mongoose v9 + Socket.IO v4 + React 19 + Vite 8)
**Researched:** 2026-12-25
**Confidence:** MEDIUM-HIGH

## Executive Summary

A classroom QR-based smart attendance system succeeds or fails on two axes: preventing remote screenshot proxy check-ins and surviving the thundering-herd UX of 100+ students scanning on mobile browsers at the start of lecture. Industry platforms (Qwickly, Top Hat, Attendance Radar) solve proxy sharing with short-lived dynamic rotating tokens, real-time instructor headcount visibility, and manual fallback overrides—explicitly avoiding brittle browser GPS geofencing, hardware fingerprinting, or native-app requirements. With `express@5.3.0`, `mongoose@9.13.6`, `socket.io@4.8.4`, `zod@4.6.7`, `react@19.3.1`, and `vite@8.4.5` already anchored in the workspace, the optimal architecture is a single-process layered Express MVC API paired with a host-scoped Socket.IO channel and a role-gated React 19 SPA.

The recommended approach replaces database-churning token rotation with stateless, server-authoritative time-stepped HMAC-SHA256 tokens derived from a per-session secret (`qrSecret`) and pushed exclusively to authenticated teacher/admin Socket.IO rooms (`session:<id>:host`). Accepting the current step ($C$) plus a tight previous-step grace window ($C - 1$, ~3–5s overlap) eliminates false rejections mid-rotation while bounding screenshot replay and killing all tokens the instant a session closes. On the frontend, rendering vector `<QRCodeSVG>` via `qrcode.react` on the teacher projector and scanning via `@yudiel/react-qr-scanner` (with bundled `zxing-wasm` fallback for iOS Safari) delivers zero-install mobile check-ins, backed by an atomic MongoDB compound unique index `{ sessionId, studentId }` to guarantee exactly one record per student per session.

Key technical and operational risks cluster around five areas: (1) an active ESM `dotenv` hoisting bug and duplicate `tsconfig`/`package.json` settings in `backend/`; (2) Express v5 (`req.query` getter, undefined `req.body`, `/*splat` syntax) and Zod v4 API breaking changes under `exactOptionalPropertyTypes`; (3) campus Wi-Fi NAT gateways triggering false `429` lockouts if rate limiters key by IP instead of `userId`; (4) mobile `getUserMedia` failing on non-HTTPS LAN origins, iOS `<video>` attributes, or React 19 `StrictMode` double-mounts; and (5) spreadsheet formula injection in CSV exports. Addressing the backend boot/proxy baseline and strict auth/index foundations in Phases 1–2 neutralizes these risks before live QR and scanner features are built.

## Key Findings

### Recommended Stack

The baseline runtime (`express@^5.3.0`, `mongoose@^9.13.6`, `socket.io@^4.8.4`, `zod@^4.6.7`, `jsonwebtoken@^9.0.3`, `bcryptjs@^3.0.3`, `react@^19.3.1`, `vite@^8.4.5`) only requires targeted React 19 / Vite 8 / `NodeNext`-compatible additions (see [STACK.md](./STACK.md) for exact versions and install commands).

**Core technologies:**
- `qrcode.react` (`^4.2.0`): Teacher-side `<QRCodeSVG>` rendering — official React 19 peer support and crisp projector scaling without server-side image streaming.
- `@yudiel/react-qr-scanner` (`^2.6.0`): Student in-browser camera scanning — React 19 native API with `paused` prop and bundled `barcode-detector`/`zxing-wasm` + `webrtc-adapter` for iOS Safari and Firefox. *(Note: prefer this over `html5-qrcode` mentioned in architecture notes.)*
- `socket.io-client` (`^4.8.4`) + `cookie` (`^2.0.2`): Exact Engine.IO v4 parity with `withCredentials: true` and direct `cookie.parse(socket.handshake.headers.cookie)` auth in `io.use()` (do not install deprecated `@types/cookie`).
- `csv-stringify` (`^6.9.0`): Server-side CSV export — native ESM/TS types, RFC 4180 quoting, and `escape_formulas: true` to block OWASP CSV injection.
- `react-router` (`^8.5.5`), `tailwindcss` + `@tailwindcss/vite` (`^4.3.5`), `lucide-react` (`^1.96.0`): React 19 routing (Library Mode, no `react-router-dom`) and Vite 8 CSS-first styling.
- `vitest` (`^5.1.2`), `supertest` (`^7.3.2`), `mongodb-memory-server` (`^12.1.0`), `@testing-library/react` (`^16.3.3`), `jsdom` (`^31.3.0`): Unified ESM/TS testing across both workspaces.

### Expected Features

Feature prioritization aligns classroom reliability with a strict self-contained v1 scope (see [FEATURES.md](./FEATURES.md)).

**Must have (table stakes — v1):**
- **Health-check & Vite proxy baseline** — fixed `server.ts` entrypoint (`dotenv/config` first) and `/api` + `/socket.io` proxy so cookies work in local dev.
- **Email/password auth & RBAC** — `bcryptjs` + HTTP-only JWT cookies, Zod validation, rate limiting, and `teacher`/`admin`/`student` role gates.
- **Courses & join-code self-enrollment** — CSPRNG course join codes (with regenerate option) and unique student enrollment.
- **Session lifecycle & rotating QR codes** — explicit `active`/`closed` session state, 10–15s rotating HMAC tokens with a 3–5s previous-step grace overlap, and projector fullscreen mode.
- **In-browser QR scanner & single-scan deduplication** — camera permission guidance, enrollment verification, distinct scan feedback states, and `{ sessionId, studentId }` uniqueness.
- **Real-time teacher live feed & manual override** — Socket.IO live check-in feed/headcount plus manual `Present`/`Absent`/`Excused` toggle for broken-camera edge cases.
- **Attendance history, summary stats & CSV export** — student attendance percentages, teacher per-session/course totals, and formula-safe CSV downloads.

**Should have (differentiators — v1 polish / v1.x):**
- Projector fullscreen high-contrast mode with synchronized rotation countdown ring (include in v1 QR view).
- Toggleable rotating 6-char alphanumeric fallback code alongside the QR.
- Configurable grace-period `Late` tagging (`lateAfterMinutes`).
- Live "Present vs. Not Yet Checked In" split roster and at-risk (`<75%`) attendance flags.

**Defer (v2+) & Anti-Features:**
- Google OAuth / SAML SSO, Canvas/Blackboard LTI sync, and recurring scheduled sessions (defer to v2+).
- Browser GPS geofencing, device/IP fingerprinting, biometrics, BLE beacons, and static QR codes (explicitly excluded due to indoor drift, campus NAT, iOS Safari gaps, and proxy vulnerability).

### Architecture Approach

The backend follows a layered Express v5 MVC + Services architecture (`routes` → `middleware` → `controllers` → `services` → `models`) sharing a single `http.Server` with Socket.IO v4, while the frontend is a role-gated React 19 SPA hydrating from `/api/auth/me` (see [ARCHITECTURE.md](./ARCHITECTURE.md)).

**Major components:**
1. **Bootstrap & Config (`server.ts`, `config/env.ts`, `config/db.ts`)** — Eager `import "dotenv/config"`, Zod env fail-fast validation, Mongoose connection + graceful shutdown, keeping `app.ts` pure for `supertest`.
2. **Auth, Validation & Error Layer (`middleware/*`, `services/tokenService.ts`)** — HTTP-only JWT verification, role guards, `res.locals.validated` Zod v4 parser (never mutating read-only `req.query`), campus-NAT-safe rate limiters, and centralized `E11000` (`409`) / `AppError` handler.
3. **QR Crypto & Socket.IO Gateway (`services/qrService.ts`, `services/qrBroadcaster.ts`, `socket/index.ts`)** — Stateless time-stepped HMAC-SHA256 signing/verification (`C` and `C-1` steps), in-memory interval ticks, and authenticated teacher/admin-only `session:<id>:host` rooms (`qr:tick`, `attendance:marked`).
4. **Mongoose Persistence (`User`, `Course`, `Enrollment`, `AttendanceSession`, `AttendanceRecord`)** — Separate `Enrollment` collection and compound unique indexes enforcing enrollment uniqueness and race-proof 1-scan-per-session deduplication.
5. **React 19 SPA (`context/AuthContext.tsx`, `lib/socket.ts`, `pages/*`)** — Singleton `socket.io-client` (`autoConnect: false`), `erasableSyntaxOnly`-compliant `as const` types, teacher live QR/roster host view, and student camera scanner.

### Critical Pitfalls

Full prevention checklists and recovery playbooks are detailed in [PITFALLS.md](./PITFALLS.md). Top pitfalls:

1. **ESM `dotenv` hoisting & Express v5/Zod v4/TSConfig traps** — Put `import "dotenv/config"` on line 1 of `server.ts`, strip duplicate `compilerOptions` from `backend/package.json`, add `"exclude": ["node_modules", "dist", "tests"]` to `backend/tsconfig.json`, never reassign `req.query`, guard `req.body ?? {}`, and use `/*splat` for Express 5 catch-all routes.
2. **Rotating QR grace-window miscalibration** — Use server-side time-stepped HMAC tokens (10–15s step) accepting only `C` and `C-1` (3–5s overlap), immediately reject all tokens when `status !== "active"`, and project dark-on-light QR codes with a 4-module quiet zone.
3. **Duplicate scan race conditions & `E11000` crashes** — Pair a synchronous `useRef` scan lock + scanner `paused` prop on the frontend with a MongoDB `{ sessionId, studentId }` unique index and explicit `code === 11000` → `409 Conflict` mapping (and set `autoIndex: process.env.NODE_ENV !== "production"`).
4. **Campus NAT IP rate-limiting lockouts** — Rate-limit `/api/attendance/scan` by authenticated `req.user.id` (not IP) and key `/api/auth/*` by `ip + normalizedEmail` (or high IP burst headroom) while configuring `trust proxy` explicitly behind reverse proxies.
5. **Mobile `getUserMedia` / iOS Safari & Socket.IO cookie failures** — Require HTTPS for LAN/mobile testing, render `<video playsInline muted autoPlay />` with `facingMode: { ideal: "environment" }` and cancellation-safe track `.stop()` cleanup, and proxy both `/api` and `/socket.io` (`ws: true`) through Vite so HTTP-only cookies work seamlessly across REST and Socket.IO.
6. **CSV formula injection** — Neutralize leading `=`, `+`, `-`, `@`, `\t`, `\r`, `\n` (and full-width equivalents) via `csv-stringify`'s `escape_formulas: true`, wrap cells per RFC 4180, and prepend UTF-8 BOM (`\uFEFF`) for Excel.

## Implications for Roadmap

Based on dependencies across the codebase, database schema, and real-time protocols, a **6-phase bottom-up build order** is recommended:

### Phase 1: Runtime Foundation, Env Validation & Dev Proxy
**Rationale:** Fixes the existing broken `server.ts`, ESM `dotenv` hoisting bug, and `tsconfig`/`package.json` duplication before any feature code runs, and wires Vite's `/api` + `/socket.io` proxy so HTTP-only cookies behave same-origin from day one.
**Delivers:** Bootable Express v5 `app.ts`/`server.ts` split, Zod `config/env.ts`, `config/db.ts`, Zod v4 `validate` middleware (`res.locals.validated`), centralized 4-arg error handler + `/*splat` 404, `GET /api/health`, Vitest + `supertest` baseline, and Vite proxy config.
**Addresses:** Health-check & dev connectivity baseline (`FEATURES.md`).
**Avoids:** ESM `dotenv` hoisting bug, Express v5 `req.query`/`req.body`/`/*splat` crashes, and `tsconfig` vs `tests/` build failures (`PITFALLS.md`).

### Phase 2: Authentication, HTTP-Only JWT Cookies & RBAC
**Rationale:** Every downstream endpoint, Mongoose ownership check, and Socket.IO handshake relies on verified `req.user` identity and role enforcement.
**Delivers:** `User` model, `tokenService` (HTTP-only `sameSite: "lax"` JWT cookies), `/api/auth/{register,login,logout,me}`, `requireAuth` + `requireRole`, campus-NAT-safe `rateLimiter`, and React `AuthContext`, `react-router` routes, `LoginPage`, `RegisterPage`, and `ProtectedRoute`.
**Uses:** `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`, `react-router`, `@tailwindcss/vite`, `lucide-react`.
**Avoids:** `localStorage` JWT leaks, cookie-clearing mismatches, and campus NAT IP rate-limit lockouts.

### Phase 3: Courses & Join-Code Self-Enrollment
**Rationale:** `Course` ownership and `Enrollment` membership are strict prerequisites for opening attendance sessions (teacher authorization) and validating student QR scans (course enrollment check).
**Delivers:** `Course` and `Enrollment` models (`{ courseId, studentId }` unique index), CSPRNG 6–8 char unambiguous `joinCode` generation + regeneration, `/api/courses` CRUD & `/api/courses/join` (rate-limited), teacher roster view, and student course dashboard.
**Addresses:** Course management & join-code self-enrollment (`FEATURES.md`).
**Avoids:** Teacher IDOR vulnerabilities, unbounded embedded roster arrays, and brute-forceable join codes.

### Phase 4: Attendance Sessions, Rotating QR Engine & Socket.IO Host Channel
**Rationale:** Isolates server-authoritative HMAC QR generation and Socket.IO teacher-room authorization before integrating mobile camera scanning.
**Delivers:** `AttendanceSession` model (`qrSecret` `select: false`, `active`/`closed` lifecycle), stateless time-stepped `qrService` (`C` and `C-1` grace window), `qrBroadcaster` interval manager, `socket/index.ts` (`cookie.parse` handshake auth + owner-verified `session:<id>:host` room), and `LiveSessionPage` / `QrProjectorCard` (`<QRCodeSVG>`, fullscreen high-contrast mode, countdown ring, reconnect status/resync).
**Uses:** `node:crypto`, `socket.io`, `cookie`, `socket.io-client`, `qrcode.react`.
**Avoids:** Static/predictable QR tokens, zero-grace false rejections, student WebSocket snooping on rotating QR ticks, and React 19 `StrictMode` zombie sockets.

### Phase 5: Student QR Scanner, Atomic Check-In & Live Feed
**Rationale:** Connects the mobile camera scanner to the rotating QR verification pipeline, database uniqueness guarantees, live teacher feed, and manual override fallback.
**Delivers:** `AttendanceRecord` model (`{ sessionId, studentId }` unique index, `QR`/`MANUAL` source), `POST /api/attendance/scan` (enrollment gate, `userId`-keyed rate limit, `E11000` → `409 Conflict`), real-time `attendance:marked` Socket.IO delta events to `:host`, manual `Present`/`Absent`/`Excused` override endpoint/UI, and `ScanAttendancePage` (`@yudiel/react-qr-scanner`, `useRef` scan lock, clear status feedback).
**Uses:** `@yudiel/react-qr-scanner`, `mongodb-memory-server` (concurrent scan tests).
**Avoids:** Duplicate scan race conditions (`E11000` 500s), iOS Safari video quirks, unstopped camera tracks on unmount, and HTTP/LAN `getUserMedia` surprises.

### Phase 6: Attendance History, Summary Stats & Formula-Safe CSV Export
**Rationale:** Aggregates unified `AttendanceRecord` data (`QR` + `MANUAL`) once check-in and override flows are finalized.
**Delivers:** Student session-by-session history and per-course attendance %, teacher per-session and course matrix statistics (with optional at-risk `<75%` highlighting), `csvService` (`csv-stringify` with `escape_formulas: true` + UTF-8 BOM + safe `Content-Disposition`), and `AttendanceHistoryPage` / export controls.
**Uses:** `csv-stringify`, Mongoose `.lean()` aggregations.
**Avoids:** CSV formula injection (`=`, `+`, `-`, `@`), broken quoting on names/titles, and Windows Excel UTF-8 corruption.

### Phase Ordering Rationale

- **Strict dependency chain:** Runtime/Proxy (1) → Auth/Cookies (2) → Courses/Enrollment (3) → Session/QR/Socket.IO (4) → Student Scan/Deduplication/Live Feed (5) → History/CSV Export (6).
- **Risk-first sequencing:** Resolving `dotenv` ESM hoisting, Express v5/Zod v4 middleware semantics, and Vite cookie proxying in Phase 1 prevents debugging phantom CORS/env issues during Phases 2–5.
- **v1.x Polish Boundary:** Differentiators like rotating alphanumeric fallback short codes, `lateAfterMinutes` grace-period tagging, and course join-code locking plug cleanly into Phases 3–5 as low-cost follow-ups once core end-to-end attendance is verified.

### Research Flags

Phases likely needing deeper research/prototyping during planning:
- **Phase 1 (Dev HTTPS & Vite 8 / Zod v4 / Express v5 verification):** Verify `zod@4.6.7` error formatting, `bcryptjs@3.0.3` TypeScript ESM imports (`@types/bcryptjs` compatibility), and whether LAN mobile testing needs `@vitejs/plugin-basic-ssl` or `mkcert`.
- **Phase 5 (`@yudiel/react-qr-scanner` + Vite 8 WASM + real iOS/Android check):** Verify Vite 8 `optimizeDeps` behavior with `barcode-detector` / `zxing-wasm` in both `vite dev` and `vite build`, and test camera lifecycle under React 19 `StrictMode` on a physical mobile device.

Phases with standard patterns (skip deep research-phase):
- **Phase 2 (Auth & RBAC):** Well-documented HTTP-only JWT cookie + `bcryptjs` + Zod + `react-router` patterns.
- **Phase 3 (Courses & Enrollment):** Standard Mongoose CRUD + unique compound index patterns.
- **Phase 4 (Sessions & Socket.IO Host Channel):** Exact HMAC-SHA256 step algorithm and `cookie.parse` handshake pattern are already specified in `ARCHITECTURE.md` and `STACK.md`.
- **Phase 6 (History & CSV Export):** Standard `.lean()` aggregations + `csv-stringify` `escape_formulas: true`.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | MEDIUM | Exact versions, `peerDependencies`, and deprecations verified live via `npm view` and workspace `package.json` files; Context7 MCP was unavailable so API nuances rely on web docs and package metadata inspection. |
| Features | HIGH | Directly grounded in `.planning/PROJECT.md` scope/anti-feature boundaries and validated against commercial QR attendance platforms. |
| Architecture | HIGH | Grounded directly in existing `backend/` and `frontend/` files plus installed Express v5 / Mongoose v9 / Socket.IO v4 / Zod v4 packages. |
| Pitfalls | MEDIUM-HIGH | Core security/concurrency pitfalls (ESM hoisting, `E11000`, CSV injection, campus NAT, Socket.IO cookies, `getUserMedia`) are well-established; newest major combinations (`typescript@^7.1.2`, `zod@^4.6.7`, `mongoose@^9.13.6`, `vite@^8.4.5`) require Phase 1 build/runtime verification. |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

- **`.planning/PROJECT.md` content:** `.planning/PROJECT.md` was empty when checked during synthesis; ensure `PROJECT.md` is populated or confirmed alongside `REQUIREMENTS.md` so all feature/scope assumptions (`FEATURES.md`) remain locked.
- **Express v5 + `bcryptjs@3.0.3` + `zod@4.6.7` + `typescript@^7.1.2` compile/runtime smoke test:** Confirm clean `tsc` compilation (`verbatimModuleSyntax` + `exactOptionalPropertyTypes`) and `bcryptjs` type definitions during Phase 1–2 setup.
- **Vite 8 WASM bundling for `@yudiel/react-qr-scanner`:** Validate `zxing-wasm` asset resolution in production `vite build` and mobile Safari `getUserMedia` over HTTPS during Phase 5 planning/execution.
- **Architecture vs. Stack minor alignment:** Standardize on `@yudiel/react-qr-scanner@^2.6.0` (over `html5-qrcode`), `cookie.parse` in Socket.IO `io.use()` (over `wrap(cookieParser())`), and `vitest` (over `node:test`) across all planning docs.

## Sources

### Primary (HIGH confidence)
- Workspace codebase & configuration inspection: `backend/package.json`, `backend/tsconfig.json`, `backend/src/app.ts`, `backend/src/server.ts`, `frontend/package.json`, `frontend/tsconfig.app.json`, `frontend/vite.config.ts`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/CONCERNS.md`.
- Live npm registry metadata (`npm view`, 2026-12-25): exact versions, `peerDependencies`, TypeScript declarations, and deprecation notices for all recommended and rejected packages.
- Installed `backend/node_modules` verification: `express@5.3.0`, `socket.io@4.8.4`, `mongoose@9.13.6`, `zod@4.6.7`.

### Secondary (MEDIUM confidence)
- Official ecosystem documentation via web search: Express v5 migration guide, Socket.IO v4 handshake cookie auth & CORS, Mongoose unique compound index `E11000` & `autoIndex`, Vite `server.proxy` WebSocket (`ws: true`), MDN `getUserMedia` Secure Context & iOS Safari `<video>` rules, OWASP CSV Formula Injection prevention (`csv-stringify` `escape_formulas: true`), `@yudiel/react-qr-scanner` & `qrcode.react` v4.2.0 React 19 compatibility.
- Commercial classroom QR attendance benchmarks: Qwickly Attendance, Top Hat, and Attendance Radar product documentation.

### Tertiary (LOW confidence)
- Runtime interplay of brand-new major versions (`typescript@^7.1.2`, `vite@^8.4.5`, `zod@^4.6.7`, `mongoose@^9.13.6`, `bcryptjs@^3.0.3` with `@types/bcryptjs` v2) — inferred from static inspection and docs; must be validated empirically in Phase 1–2.

---
*Research completed: 2026-12-25*
*Ready for roadmap: yes*
