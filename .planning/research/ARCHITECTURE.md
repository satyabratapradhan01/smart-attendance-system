# Architecture Research

**Domain:** QR-Based Smart Attendance System (Express v5 + TypeScript ESM + Mongoose + Socket.IO + React 19 SPA)
**Researched:** 2026-12-24
**Confidence:** HIGH (existing stack/constraints verified from workspace files; integration patterns cross-checked with Express v5, Socket.IO v4, Mongoose v9, and Vite v8 documentation — MEDIUM-HIGH)

## Standard Architecture

### System Overview

The system extends the existing decoupled two-package monorepo (`backend/` + `frontend/`) into a **layered MVC REST API + Socket.IO real-time host channel** backed by MongoDB, paired with a **role-gated React 19 SPA**. Express handles all mutations and state-changing reads (auth, course enrollment, session lifecycle, attendance scan writes, CSV exports), while Socket.IO is strictly scoped as a low-latency push transport for **authenticated teachers/admins** (`session:<id>:host` rooms) to receive rotating QR ticks and live student check-in events.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                     Frontend SPA (React 19 + Vite 8)                         │
│  ┌────────────────┐  ┌─────────────────┐  ┌───────────────────────────────┐  │
│  │  AuthContext   │  │   Role Routes   │  │  Feature Views                │  │
│  │  (/api/auth/me)│  │ (Teacher/Admin  │  │  - Teacher Live QR Projector  │  │
│  │  HTTP-only JWT │  │  vs Student)    │  │  - Student Camera QR Scanner  │  │
│  └───────┬────────┘  └────────┬────────┘  │  - Course Mgmt & History/CSV  │  │
│          │                    │           └──────────────┬────────────────┘  │
│          └───────────────┬────┴──────────────────────────┘                   │
│                          ▼                                                   │
│        ┌───────────────────────────────────────────────────┐                 │
│        │  API Fetch Client (/api/*, credentials: include)  │                 │
│        │  Singleton Socket.IO Client (/socket.io, ws:true) │                 │
│        └─────────────────┬───────────────────┬─────────────┘                 │
└──────────────────────────┼───────────────────┼───────────────────────────────┘
                           │ HTTP (REST/JSON)  │ WebSocket (Socket.IO)
                           ▼                   ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                Backend Server Process (`backend/src/server.ts`)              │
│     `import "dotenv/config"` → `connectDB()` → `http.createServer(app)`      │
├──────────────────────────────────────┬───────────────────────────────────────┤
│   Express v5 MVC (`app.ts`)          │   Socket.IO v4 (`socket/index.ts`)      │
│   helmet → cors → cookieParser →     │   io.use(wrap(cookieParser()))        │
│   express.json → rateLimit           │   io.use(verifySocketJwt)             │
│   ┌───────────────────────────────┐  │   Rooms:                              │
│   │ Routes → Middleware (Zod/RBAC)│  │   - session:<id>:host (Teacher/Admin) │
│   │        → Controllers          │  │   - session:<id>:feed (Optional sync) │
│   └──────────────┬────────────────┘  └──────────────────┬────────────────────┘
│                  ▼                                      │                    │
│   ┌─────────────────────────────────────────────────────▼──────────────────┐ │
│   │  Domain Services (`services/`)                                         │ │
│   │  - tokenService (JWT issue/verify)   - qrService (HMAC-SHA256 + grace) │ │
│   │  - qrBroadcaster (active intervals)  - csvService (sanitized export)   │ │
│   └──────────────────────────────────┬─────────────────────────────────────┘ │
│                                      ▼                                       │
│   ┌────────────────────────────────────────────────────────────────────────┐ │
│   │  Mongoose v9 Models (`models/`)                                        │ │
│   │  User · Course · Enrollment · AttendanceSession · AttendanceRecord     │ │
│   └──────────────────────────────────┬─────────────────────────────────────┘ │
└──────────────────────────────────────┼───────────────────────────────────────┘
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        Persistence Layer (MongoDB)                           │
│   Unique Indexes: User.email · Course.joinCode · Enrollment(course,student)  │
│                   AttendanceRecord(sessionId, studentId) [atomic dedup]      │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Implementation Anchor |
|-----------|----------------|-----------------------|
| Process Bootstrap | Load `.env` first, validate env via Zod, connect MongoDB, bind `http.createServer(app)`, attach Socket.IO, handle `SIGINT`/`SIGTERM` | `backend/src/server.ts`, `backend/src/config/env.ts`, `backend/src/config/db.ts` |
| Express App Shell | Configure `helmet`, `cors`, `cookieParser`, `express.json({ limit })`, mount `/api` router, 404 fallback, centralized `errorHandler` | `backend/src/app.ts` |
| Auth & RBAC Middleware | Verify HTTP-only JWT cookie (`req.user`), enforce role (`teacher` / `admin` / `student`), rate-limit auth & scan endpoints | `backend/src/middleware/auth.ts`, `backend/src/middleware/rateLimiter.ts` |
| Validation & Error Layer | Zod v4 request schema validation (`z.flattenError`) and typed `AppError` handling (`E11000` -> `409`, Zod -> `400`) | `backend/src/middleware/validate.ts`, `backend/src/middleware/errorHandler.ts` |
| MVC Controllers & Routes | Thin HTTP transport layer: parse validated inputs, invoke services/models, emit Socket.IO notifications, return `{ success, data }` | `backend/src/controllers/*`, `backend/src/routes/*` |
| QR Crypto & Rotation Services | Generate per-session secret, compute time-stepped HMAC-SHA256 payloads, verify current + grace step (`C`, `C-1`), push host ticks | `backend/src/services/qrService.ts`, `backend/src/services/qrBroadcaster.ts` |
| Socket.IO Gateway | Authenticate handshake cookies via `io.use`, authorize `session:<id>:host` join by course ownership, manage room broadcasts | `backend/src/socket/index.ts` |
| Mongoose Data Layer | Enforce schema validation, password hashing, and compound unique indexes for enrollment and 1-scan-per-session deduplication | `backend/src/models/*` |
| Vite Dev Proxy & API Client | Proxy `/api` and `/socket.io` (`ws: true`) to `localhost:5000` so HTTP-only cookies stay same-origin in local dev | `frontend/vite.config.ts`, `frontend/src/api/client.ts` |
| React 19 SPA & Scanner/Host Views | Auth state hydration, role-based route guards, teacher live QR display + attendance feed, student camera QR scanner + history | `frontend/src/context/AuthContext.tsx`, `frontend/src/pages/*` |

## Recommended Project Structure

```
backend/
├── .env.example                 # Required env keys (PORT, MONGO_URI, CLIENT_URL, JWT_SECRET, COOKIE_SECURE)
├── tsconfig.json                # Single TS config (NodeNext, strict, noUncheckedIndexedAccess, exclude tests/)
└── src/
    ├── server.ts                # `import "dotenv/config"` FIRST → connectDB → http.createServer → initSocket → listen
    ├── app.ts                   # Pure Express v5 app factory (testable without opening sockets)
    ├── config/
    │   ├── env.ts               # Zod-validated environment constants (fails fast on boot)
    │   └── db.ts                # Mongoose connect/disconnect + syncIndexes hook
    ├── models/
    │   ├── User.ts              # email (unique), passwordHash (select:false), role, studentId
    │   ├── Course.ts            # code, title, teacherId (ref User), joinCode (unique)
    │   ├── Enrollment.ts        # courseId + studentId (unique compound index)
    │   ├── AttendanceSession.ts # courseId, teacherId, status, qrSecret (select:false), rotationIntervalSec
    │   └── AttendanceRecord.ts  # sessionId + studentId (unique compound index), courseId, markedAt, qrStep
    ├── middleware/
    │   ├── auth.ts              # requireAuth (JWT cookie) + requireRole(...roles)
    │   ├── validate.ts          # Zod v4 body/params/query parser middleware
    │   ├── rateLimiter.ts       # express-rate-limit presets (authLimiter, scanLimiter)
    │   └── errorHandler.ts      # AppError class, Mongo E11000 mapper, 4-arg Express 5 error handler
    ├── services/
    │   ├── tokenService.ts      # JWT sign/verify + HTTP-only cookie set/clear helpers
    │   ├── qrService.ts         # Time-stepped HMAC-SHA256 QR token sign/verify with C / C-1 grace window
    │   ├── qrBroadcaster.ts     # Active session interval registry emitting `qr:tick` to `:host` rooms
    │   └── csvService.ts        # Safe CSV serialization (neutralizing Excel/Sheets formula injection)
    ├── controllers/
    │   ├── authController.ts    # register, login, logout, me
    │   ├── courseController.ts  # createCourse, listCourses, joinByCode, getCourseRoster
    │   ├── sessionController.ts # startSession, closeSession, getActiveSession, exportSessionCsv
    │   └── attendanceController.ts # scanQr, getSessionRecords, getStudentHistory, getCourseStats
    ├── routes/
    │   ├── index.ts             # Mounts /health, /auth, /courses, /sessions, /attendance under /api
    │   ├── authRoutes.ts
    │   ├── courseRoutes.ts
    │   ├── sessionRoutes.ts
    │   └── attendanceRoutes.ts
    └── socket/
        └── index.ts             # initSocket(httpServer), getIO(), wrap(cookieParser()), room join auth

frontend/
├── vite.config.ts               # `/api` and `/socket.io` (ws: true) dev proxies to localhost:5000
├── tsconfig.app.json            # Add `"strict": true` alongside existing `erasableSyntaxOnly: true`
└── src/
    ├── main.tsx                 # StrictMode root mount
    ├── App.tsx                  # Router + AuthProvider + role-protected route tree
    ├── types/
    │   └── domain.ts            # Shared DTO types & `as const` role unions (no TS `enum` due to erasableSyntaxOnly)
    ├── api/
    │   └── client.ts            # Typed fetch wrapper with `credentials: 'include'` & error normalization
    ├── lib/
    │   └── socket.ts            # Singleton `io({ autoConnect: false, withCredentials: true })`
    ├── context/
    │   └── AuthContext.tsx      # Current user, loading state, login/register/logout actions
    ├── components/
    │   ├── ProtectedRoute.tsx   # Redirects unauthenticated or wrong-role users
    │   ├── QrProjectorCard.tsx  # Renders SVG QR (`qrcode.react`) + countdown ring + connection badge
    │   └── QrCameraScanner.tsx  # Wraps `html5-qrcode` camera lifecycle with scan debounce
    └── pages/
        ├── LoginPage.tsx
        ├── RegisterPage.tsx
        ├── TeacherDashboardPage.tsx
        ├── LiveSessionPage.tsx  # Teacher host view: rotating QR + live Socket.IO check-in table + Close/CSV
        ├── StudentDashboardPage.tsx # Enrolled courses + join-by-code form + attendance summary
        ├── ScanAttendancePage.tsx   # Student camera scanner + instant confirmation/error feedback
        └── AttendanceHistoryPage.tsx
```

### Structure Rationale

- **App vs. Server Split (`app.ts` / `server.ts`):** Preserves the existing separation in `backend/src/app.ts` and `backend/src/server.ts`. Keeping `app.ts` free of `app.listen()`, Mongoose boot, and `setInterval` timers allows HTTP integration tests (via `node:test` + `supertest`) to exercise Express routes directly.
- **`config/env.ts` + `import "dotenv/config"`:** Fixes the existing ESM hoisting bug where `backend/src/app.ts` reads `process.env.CLIENT_URL` before `dotenv.config()` executes.
- **`services/` Layer Inside MVC:** Keeps controllers thin (~20–40 lines) and isolates security-critical logic (HMAC QR rotation, JWT cookie signing, CSV sanitization, interval cleanup) as pure, unit-testable functions.
- **Separate `Enrollment` Collection:** Prevents unbounded document growth inside `Course` arrays and supports fast indexed queries in both directions ("my courses" for a student, "enrolled roster" for a teacher).
- **`erasableSyntaxOnly: true` Compliance in `frontend/`:** `frontend/tsconfig.app.json` prohibits TypeScript `enum` declarations and constructor parameter properties; using `export const ROLES = { TEACHER: 'teacher', ... } as const` keeps frontend builds clean.

## Architectural Patterns

### Pattern 1: Time-Stepped HMAC-SHA256 Rotating QR Tokens with Grace Window

**What:** Instead of storing a new random QR token in MongoDB every 10–15 seconds (high DB write churn) or encoding a verbose ~250-byte JWT inside the QR matrix (dense QR code that fails to scan across a lecture hall), each `AttendanceSession` stores a 32-byte server-only `qrSecret` (`select: false`). Every rotation step $C = \lfloor \text{nowMs} / (\text{rotationIntervalSec} \times 1000) \rfloor$, the server computes a compact signed payload using Node's native `crypto.createHmac('sha256', qrSecret)`.

**When to use:** Always for live classroom projection where multiple students scan simultaneously within 10–15 second windows and screenshots must expire rapidly.

**Trade-offs:**
- (+) **Zero per-tick DB writes** and **compact QR payload** (~75 chars, low QR version, fast mobile focus from the back row).
- (+) **Server-authoritative clock**: clients never hold `qrSecret`; teacher browser only displays payloads pushed over the authenticated `:host` Socket.IO room.
- (+) **Instant revocation**: closing the session (`status = 'closed'`) immediately invalidates all steps, including the grace window.
- (-) Because a token is valid for its step (plus 1 grace step) rather than burned globally after 1 scan (all students in the room scan the same projected QR!), **screenshot forwarding within the ~15–30s window is bounded rather than theoretically zero**—which is acceptable per v1 scope without GPS/device fingerprinting.

**Example:**
```typescript
// backend/src/services/qrService.ts
import crypto from "node:crypto";

export interface QrTokenPayload {
  token: string;
  step: number;
  expiresAt: number;
}

export function getCurrentStep(nowMs: number, intervalSec: number): number {
  return Math.floor(nowMs / (intervalSec * 1000));
}

export function signQrStep(sessionId: string, qrSecret: string, step: number, intervalSec: number): QrTokenPayload {
  const mac = crypto
    .createHmac("sha256", qrSecret)
    .update(`${sessionId}:${step}`)
    .digest("base64url")
    .slice(0, 22); // 132 bits — compact for low-density QR + collision/brute-force safe

  return {
    token: `v1.${sessionId}.${step}.${mac}`,
    step,
    expiresAt: (step + 1) * intervalSec * 1000,
  };
}

export function verifyQrToken(
  rawToken: string,
  qrSecret: string,
  intervalSec: number,
  nowMs = Date.now(),
): { valid: true; sessionId: string; step: number } | { valid: false; reason: "MALFORMED" | "EXPIRED" | "INVALID_SIG" } {
  const parts = rawToken.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return { valid: false, reason: "MALFORMED" };

  const [, sessionId, stepStr, providedMac] = parts;
  if (!sessionId || !stepStr || !providedMac || !/^\d+$/.test(stepStr)) {
    return { valid: false, reason: "MALFORMED" };
  }

  const step = Number(stepStr);
  const currentStep = getCurrentStep(nowMs, intervalSec);
  // Grace window: accept current step (C) and immediate previous step (C - 1)
  if (step > currentStep || step < currentStep - 1) {
    return { valid: false, reason: "EXPIRED" };
  }

  const expectedMac = crypto
    .createHmac("sha256", qrSecret)
    .update(`${sessionId}:${step}`)
    .digest("base64url")
    .slice(0, 22);

  const a = Buffer.from(providedMac);
  const b = Buffer.from(expectedMac);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "INVALID_SIG" };
  }

  return { valid: true, sessionId, step };
}
```

### Pattern 2: HTTP-Only Cookie Auth Shared Across Express v5 and Socket.IO v4

**What:** Issue a single `httpOnly`, `sameSite: "lax"` (or `"strict"` when same-origin via proxy/reverse-proxy), `secure: env.COOKIE_SECURE` JWT cookie on `/api/auth/login` and `/api/auth/register`. Share the exact same cookie authentication logic with Socket.IO by wrapping `cookie-parser` in `io.use(...)` and reading `socket.request.cookies`.

**When to use:** Whenever React SPA and Socket.IO must share authentication without exposing JWTs to `localStorage` (XSS protection).

**Trade-offs:**
- (+) No `Authorization` header plumbing or `localStorage` token leaks in frontend code.
- (+) Socket.IO handshake automatically rejects unauthenticated WebSocket upgrades before any room join happens.
- (-) In local dev, Vite (`localhost:5173`) and Express (`localhost:5000`) are cross-port; **configuring Vite `server.proxy` for both `/api` and `/socket.io`** makes cookies same-origin automatically and eliminates `SameSite` headaches.

**Example:**
```typescript
// backend/src/socket/index.ts
import { Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import type { RequestHandler } from "express";
import cookieParser from "cookie-parser";
import { verifyAccessToken } from "../services/tokenService.js";
import { env } from "../config/env.js";

let ioInstance: Server | null = null;

const wrap = (mw: RequestHandler) =>
  (socket: { request: unknown }, next: (err?: Error) => void) =>
    mw(socket.request as Parameters<RequestHandler>[0], {} as Parameters<RequestHandler>[1], next);

export function initSocket(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_URL, credentials: true },
  });

  io.use(wrap(cookieParser()));
  io.use((socket, next) => {
    const req = socket.request as { cookies?: Record<string, string> };
    const token = req.cookies?.accessToken;
    if (!token) return next(new Error("UNAUTHORIZED"));

    try {
      socket.data.user = verifyAccessToken(token);
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("session:join-host", async (sessionId: string, ack?: (res: { ok: boolean }) => void) => {
      // Verify role is teacher/admin AND owns sessionId in MongoDB before joining `:host`
      // Never allow students into `session:${sessionId}:host` (would leak rotating QR tokens)
      ...
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): Server {
  if (!ioInstance) throw new Error("Socket.IO not initialized");
  return ioInstance;
}
```

### Pattern 3: Atomic Single-Scan Deduplication via Compound Unique Index

**What:** Enforce the "1 scan per student per session" invariant at the MongoDB storage engine layer using `attendanceRecordSchema.index({ sessionId: 1, studentId: 1 }, { unique: true })`, rather than relying solely on a check-then-insert (`findOne` then `create`) in application code.

**When to use:** Always for attendance submission, where double-taps, retries, or concurrent requests from two tabs would race past an application-level `findOne` check.

**Trade-offs:**
- (+) Race-condition proof under concurrent requests; MongoDB guarantees at most one record per `(sessionId, studentId)` pair.
- (+) Also serves as the primary index for duplicate checks and teacher session roster lookups.
- (-) Must catch `MongoServerError` (`code === 11000`) in controller/error middleware and map it cleanly to `409 Conflict` ("Attendance already marked for this session"), and call `Model.syncIndexes()` on startup if indexes evolve.

### Pattern 4: Express v5 Native Async Propagation + Strict `NodeNext` ESM Hygiene

**What:** Express v5 (`^5.3.0` installed) natively catches rejected promises returned by `async` route handlers and forwards them to the 4-argument `errorHandler(err, req, res, next)` registered last in `app.ts`. Combined with `backend/tsconfig.json` flags (`verbatimModuleSyntax`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), all controllers remain clean `async` functions without `express-async-handler` wrappers.

**Trade-offs:**
- (+) Eliminates `try/catch` boilerplate across all controllers while keeping centralized error formatting (`{ success: false, message, errors? }`).
- (-) Under `noUncheckedIndexedAccess: true`, `req.params.id` or array indexing can be `string | undefined`; validate `req.params` with Zod middleware (`validate({ params: ... })`) so controllers receive guaranteed types.

## Data Flow

### Request Flow (Standard REST Mutation)

```
Browser (fetch + Cookie)
    ↓
Vite Proxy (/api/* → :5000) [dev] / Reverse Proxy [prod]
    ↓
Express App (helmet → cors → cookieParser → express.json → rateLimiter)
    ↓
Route Middleware (requireAuth → requireRole → zodValidate)
    ↓
Controller (thin orchestration) → Service (business/crypto logic) → Mongoose Model
    ↓                                                                    ↓
Socket.IO Broadcast (if live state changed)                    MongoDB Write/Read
    ↓
JSON Response ({ success: true, data }) ← Error Middleware (on throw / E11000 / Zod)
```

### State Management (Frontend)

```
AuthContext (/api/auth/me on mount)
    ├── Unauthenticated → /login, /register
    ├── Role: student   → StudentDashboard / ScanAttendance / History
    └── Role: teacher   → TeacherDashboard / LiveSessionPage
                                                │
                                    socket.emit('session:join-host', sessionId)
                                                │
                            ┌───────────────────┴───────────────────┐
                            ▼                                       ▼
                    on('qr:tick')                        on('attendance:marked')
              Updates QR SVG + countdown             Prepends student row + count
```

### Key Data Flows

#### 1. Rotating QR Generation → Student Scan → Validation → DB Write → Socket.IO Broadcast (End-to-End)

1. **Session Start (`POST /api/sessions` — Teacher/Admin):**
   - `requireAuth` + `requireRole("teacher", "admin")` + Zod validation confirm the teacher owns `courseId`.
   - `sessionController` generates a 32-byte `qrSecret` (`crypto.randomBytes(32).toString("hex")`), creates `AttendanceSession` (`status: "active"`, `rotationIntervalSec: 15`), and registers the session with `qrBroadcaster.start(sessionId, qrSecret, rotationIntervalSec)`.
   - Returns `{ session, initialQr: signQrStep(...) }` (`201 Created`).
2. **Host Room Subscription & QR Rotation (`Socket.IO`):**
   - Teacher's `LiveSessionPage` connects via singleton `socket` (`withCredentials: true`) and emits `session:join-host` with `sessionId`.
   - Server verifies `socket.data.user` owns the course, joins socket to `session:${sessionId}:host`, and immediately sends the current `qr:tick`.
   - Every `rotationIntervalSec` (aligned to step boundaries, e.g., every 15s), `qrBroadcaster` computes `signQrStep(sessionId, qrSecret, currentStep, intervalSec)` and calls `io.to(\`session:${sessionId}:host\`).emit("qr:tick", payload)`.
   - Teacher's `QrProjectorCard` renders `payload.token` via `qrcode.react` and counts down to `payload.expiresAt`.
3. **Student Scan (`POST /api/attendance/scan` — Student):**
   - Student opens `ScanAttendancePage`; `html5-qrcode` decodes `v1.<sessionId>.<step>.<mac>` from the projected QR and calls `POST /api/attendance/scan` with `{ token }`, protected by `scanLimiter` (`express-rate-limit`), `requireAuth`, and `requireRole("student")`.
4. **Multi-Gate Validation (`attendanceController` / `attendanceService`):**
   - **Parse & syntax check:** Extract `sessionId` and `step` from `token` (reject `400` if malformed).
   - **Session lookup:** Query `AttendanceSession.findById(sessionId).select("+qrSecret")` — reject `404` if missing, `409`/`400` if `status !== "active"`.
   - **Cryptographic + time-window check:** Call `verifyQrToken(token, session.qrSecret, session.rotationIntervalSec)`. Accepts only valid HMAC signatures for `currentStep` or `currentStep - 1` (grace window); older screenshots fail with `400/410` (`QR code expired — please scan the current code`).
   - **Enrollment check:** Verify `Enrollment.exists({ courseId: session.courseId, studentId: req.user.userId })`; reject `403` if student is not enrolled in the course.
5. **Atomic DB Write & Duplicate Guard:**
   - Insert `AttendanceRecord.create({ sessionId, courseId: session.courseId, studentId: req.user.userId, qrStep: step, markedAt: new Date() })`.
   - If MongoDB raises `MongoServerError` with `code === 11000` (from unique index `{ sessionId: 1, studentId: 1 }`), respond `409 Conflict` ("Attendance already marked for this session").
6. **Real-Time Broadcast to Teacher Feed:**
   - On insert success, controller calls:
     `getIO().to(\`session:${sessionId}:host\`).emit("attendance:marked", { recordId, student: { id, name, email, studentId }, markedAt })`.
   - Teacher's `LiveSessionPage` updates the live roster counter and check-in feed instantaneously without polling; student receives `201 Created` with timestamp confirmation.
7. **Session Close (`PATCH /api/sessions/:id/close` — Teacher/Admin):**
   - Sets `status = "closed"`, `endedAt = new Date()`, stops `qrBroadcaster.stop(sessionId)`, and emits `session:closed` to `session:${sessionId}:host`.

#### 2. Self-Enrollment & Course Access Flow

1. Teacher creates a course (`POST /api/courses`) → server generates a unique 6–8 char alphanumeric `joinCode` (excluding ambiguous `0/O`, `1/I/L`).
2. Student submits `POST /api/courses/join` with `{ joinCode }` → server finds course, inserts `Enrollment` (unique index `{ courseId, studentId }` returns `409` if already enrolled), and returns course summary.

## Suggested Build Order

Build in strict bottom-up dependency order so each layer is runnable and testable before higher layers depend on it:

```
Phase 1: Runtime Shell, Env, DB & Proxy
   (Fixes ESM hoisting bug, restores server.ts, connects MongoDB, wires Vite /api + /socket.io proxy)
      │
      ▼
Phase 2: Auth, HTTP-Only JWT Cookies & RBAC
   (User model, tokenService, requireAuth/requireRole, rateLimiter, Login/Register SPA + ProtectedRoute)
      │
      ▼
Phase 3: Courses & Join-Code Enrollment
   (Course + Enrollment models, teacher course creation, student join-code self-enrollment)
      │
      ├──────────────────────────────────────────┐
      ▼                                          ▼
Phase 4: Rotating QR Sessions & Socket.IO   (depends on Course ownership + JWT cookie auth)
   (AttendanceSession, qrService HMAC, socket/index.ts cookie auth + :host room, qrBroadcaster, Teacher Live QR UI)
      │
      ▼
Phase 5: Student QR Scan, Atomic Check-In & Live Feed
   (AttendanceRecord unique index, /api/attendance/scan, E11000 handling, attendance:marked event, Student Camera Scanner UI)
      │
      ▼
Phase 6: History, Summary Stats & CSV Export
   (Mongoose aggregation stats, csvService with formula sanitization, Student history & Teacher export views)
```

**Why this order:**
- Phase 1 resolves the existing broken `server.ts` + ESM `dotenv` hoisting bug and eliminates CORS/cookie friction via Vite proxy before any feature code is written.
- Phase 2 establishes `req.user` and cookie identity, which both REST controllers (Phase 3–6) and Socket.IO handshake auth (Phase 4) depend on.
- Phase 3 creates `Course` and `Enrollment`, which are prerequisites for both teacher session ownership (Phase 4) and student enrollment checks during QR scanning (Phase 5).
- Separating Phase 4 (QR generation + Socket.IO host room) from Phase 5 (QR scan + DB write + live check-in broadcast) keeps each milestone verifiable with clear boundaries.

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| **0–1k users (Single campus / v1 target)** | Single Node.js process (`http.createServer` + Express + Socket.IO in-memory rooms + in-memory `qrBroadcaster` intervals + `express-rate-limit` memory store) and single MongoDB instance are completely sufficient. Zero Redis overhead needed. |
| **1k–25k users (Multi-department concurrency)** | Add compound read indexes (`{ courseId: 1, markedAt: -1 }`, `{ studentId: 1, markedAt: -1 }`), paginate `/records` and `/history` endpoints, and run `compression` or offload CSV streaming for large rosters. |
| **25k+ users / Multi-instance horizontal scaling** | In-memory `qrBroadcaster` intervals, Socket.IO rooms, and `express-rate-limit` stores break across multiple Node instances. Introduce Redis with `@socket.io/redis-adapter`, `rate-limit-redis`, and move QR tick scheduling to deterministic step derivation or a single leader/Redis pub-sub worker. |

### Scaling Priorities

1. **First bottleneck:** Missing MongoDB indexes on `AttendanceRecord` (`{ sessionId: 1, studentId: 1 }`, `{ studentId: 1, courseId: 1 }`) and `Enrollment` (`{ studentId: 1 }`) during simultaneous class dismissals (100+ students scanning within a 15-second window). Fix from day one via schema `.index(...)` definitions.
2. **Second bottleneck:** In-memory state (`qrBroadcaster` `Map<sessionId, NodeJS.Timeout>` and Socket.IO room state) if ever scaled beyond 1 Node process; isolated behind `qrBroadcaster.ts` and `socket/index.ts` interfaces so Redis can be swapped in without changing controllers.

## Anti-Patterns

### Anti-Pattern 1: Eager `process.env` Reads Before `dotenv` in ESM (`backend/` existing bug)

**What people do:** Import `app.ts` (which evaluates `process.env.CLIENT_URL` at module top level) before `dotenv.config()` runs in `server.ts`.
**Why it's wrong:** ESM static `import` statements hoist and execute `app.ts` before `server.ts` body lines run, leaving `CLIENT_URL` `undefined` at `cors()` initialization.
**Do this instead:** Put `import "dotenv/config";` as line 1 of `backend/src/server.ts`, and parse/validate all environment variables inside `backend/src/config/env.ts` using Zod before creating CORS/JWT/DB configurations.

### Anti-Pattern 2: Broadcasting Rotating QR Tokens to Unverified or Student Socket Rooms

**What people do:** Emit `qr:tick` to a generic room `io.to(sessionId)` that both the teacher projector and student clients can join.
**Why it's wrong:** Any enrolled student could connect a Socket.IO client from off-campus and receive live rotating QR payloads directly over WebSocket, completely bypassing the classroom projector.
**Do this instead:** Isolate QR ticks and live check-in streams to `session:${sessionId}:host`, and authorize `session:join-host` exclusively when `socket.data.user.role` is `"teacher"` or `"admin"` AND owns the session's course.

### Anti-Pattern 3: Check-Then-Insert Duplicate Scan Prevention (`findOne` → `create`)

**What people do:** Query `AttendanceRecord.findOne({ sessionId, studentId })` and only call `.create()` if null, without a unique index.
**Why it's wrong:** Two rapid scan taps or slow-network retries execute `findOne` concurrently before either writes, creating duplicate attendance documents.
**Do this instead:** Define `{ sessionId: 1, studentId: 1 }` with `{ unique: true }` on `AttendanceRecord` and handle `MongoServerError` `code === 11000` cleanly as HTTP `409 Conflict`.

### Anti-Pattern 4: Storing Rotating QR State in MongoDB Every Tick or Creating Raw `new Socket()` Inside React Components

**What people do:** Write a new token document to MongoDB every 10–15 seconds, or call `io()` directly inside a component `useEffect` in React 19 `StrictMode`.
**Why it's wrong:** Per-tick DB writes create unnecessary write locks/TTL churn, and React 19 `StrictMode` double-mounts components in dev, spawning duplicate zombie WebSocket connections and leaked event listeners.
**Do this instead:** Derive QR tokens statelessly from a per-session `qrSecret` using time-stepped HMAC-SHA256, and instantiate a single `socket` module (`autoConnect: false`) with explicit `socket.on` / `socket.off` cleanup in `useEffect`.

### Anti-Pattern 5: Unsanitized CSV Export

**What people do:** Join student names/emails/course titles directly into CSV rows.
**Why it's wrong:** A student whose name starts with `=`, `+`, `-`, or `@` triggers CSV formula injection when opened in Excel or Google Sheets by a teacher/admin.
**Do this instead:** Prefix any cell matching `/^[=+\-@\t\r]/` with a single quote (`'`) and RFC-4180 quote cells inside `services/csvService.ts`.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| MongoDB (`mongoose@^9.13.6`) | Persistent connection pool initialized in `config/db.ts` before HTTP listen | Call `syncIndexes()` or rely on `autoIndex` in dev; handle `SIGINT`/`SIGTERM` `mongoose.disconnect()` |
| Browser Camera (`MediaDevices.getUserMedia` via `html5-qrcode`) | Client-side video stream decoding QR strings | Requires HTTPS in production (or `localhost` in dev); gracefully surface permission-denied / no-camera states |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `frontend/` ↔ `backend/` (HTTP) | JSON REST over `/api/*` (`credentials: "include"`) | Vite `server.proxy` forwards `/api` to `http://localhost:5000` in dev; `CLIENT_URL` CORS allowlist in prod |
| `frontend/` ↔ `backend/` (Realtime) | Socket.IO v4 over `/socket.io/*` (`ws: true` proxy) | Cookie JWT verified on handshake (`io.use`); host-only room `session:<id>:host` for `qr:tick` and `attendance:marked` |
| `controllers/` ↔ `socket/` | `getIO().to(\`session:${id}:host\`).emit(...)` | `socket/index.ts` owns `io` singleton so controllers trigger broadcasts without circular imports with `server.ts` |
| `backend/src/` ↔ `backend/tsconfig.json` | Strict ESM (`NodeNext`, `verbatimModuleSyntax`, `exactOptionalPropertyTypes`) | Always use `.js` relative import extensions and `import type`; remove stale `compilerOptions` block from `backend/package.json` |

## Sources

- Workspace codebase & constraints verified directly in:
  - `backend/package.json`, `backend/tsconfig.json`, `backend/src/app.ts`, `backend/src/server.ts`
  - `frontend/package.json`, `frontend/tsconfig.app.json`, `frontend/vite.config.ts`
  - `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/CONCERNS.md`
- Installed backend ESM compatibility & Zod v4 error APIs (`z.flattenError`, `error.issues`) verified directly against `backend/node_modules` (`express@5.3.0`, `socket.io@4.8.4`, `mongoose@9.13.6`, `zod@4.6.7`).
- Cross-checked ecosystem patterns via web search (`MEDIUM` confidence):
  - Express v5 native async promise rejection forwarding to 4-arg error middleware (`expressjs.com`)
  - Socket.IO v4 + Express `http.createServer` + `wrap(cookieParser())` authentication (`socket.io`)
  - Mongoose compound unique index + `MongoServerError` `E11000` handling (`mongoosejs.com`)
  - Vite `server.proxy` WebSocket (`ws: true`) configuration + React `StrictMode` singleton `socket.io-client` lifecycle (`vite.dev`)
  - Dynamic rotating QR attendance systems using time-stepped HMAC + grace window (`C`, `C-1`)

---
*Architecture research for: QR-Based Smart Attendance System*
*Researched: 2026-12-24*
