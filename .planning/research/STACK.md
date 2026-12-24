# Stack Research

**Domain:** Full-stack QR-Based Smart Attendance System (Express v5 + TypeScript `NodeNext` + Mongoose + Socket.IO + React 19 + Vite 8)
**Researched:** 2026-12-25
**Confidence:** MEDIUM (verified against live npm registry metadata and cross-checked with web documentation; Context7 MCP unavailable in this environment)

> **Scope Note:** Core packages already installed in `backend/package.json` (`express` `^5.3.0`, `mongoose` `^9.13.6`, `socket.io` `^4.8.4`, `jsonwebtoken` `^9.0.3`, `bcryptjs` `^3.0.3`, `cookie-parser` `^1.4.7`, `express-rate-limit` `^8.7.6`, `zod` `^4.6.7`, `helmet` `^9.0.0`, `cors` `^2.8.6`, `dotenv` `^18.0.10`, `tsx` `^4.23.16`) and `frontend/package.json` (`react` `^19.3.1`, `react-dom` `^19.3.1`, `vite` `^8.4.5`) are treated as fixed baseline dependencies. Recommendations below specify the exact ecosystem additions needed to deliver rotating QR generation/scanning, Socket.IO live feeds, JWT cookie handshakes, CSV export, routing/UI, and monorepo testing.

## Recommended Stack

### Core Technologies (Additions & Integration Layer)

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| `qrcode.react` | `^4.2.0` | Teacher-side QR code rendering | Officially supports React 19 (`peerDependencies`: `^16.8.0 \|\| ^17.0.0 \|\| ^18.0.0 \|\| ^19.0.0`). `<QRCodeSVG>` renders crisp vector QR codes directly from the rotating token string on classroom projectors at any zoom level with zero server-side image generation overhead. |
| `@yudiel/react-qr-scanner` | `^2.6.0` | Student in-browser camera QR scanning | Native React 19 hook/component API (`<Scanner />`, `useDevices`) with TypeScript types, `paused` prop to prevent duplicate scan bursts, and bundled `barcode-detector` (`^3.1.3` using `zxing-wasm` WASM) + `webrtc-adapter` (`^9.0.5`) so scanning works reliably on iOS Safari and Firefox without native `window.BarcodeDetector`. |
| `socket.io-client` | `^4.8.4` | Frontend WebSocket client for live attendance feed | Exact version parity (`4.8.4`) with the installed backend `socket.io` (`^4.8.4`), guaranteeing Engine.IO v4 protocol compatibility and `withCredentials: true` cookie forwarding on handshakes. |
| `csv-stringify` | `^6.9.0` | Server-side attendance CSV export | Native ESM + TypeScript `.d.ts` support (`csv-stringify/sync` and streaming API), RFC 4180 escaping, and a built-in `escape_formulas: true` option that neutralizes OWASP CSV/Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r` prefixes) out of the box. |
| `vitest` | `^5.1.2` | Unified backend & frontend test runner | `vite: ^8.0.0` peer-compatible (`^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0`), runs native TypeScript and `NodeNext` ESM without Babel/Jest hacks, and provides one consistent `describe`/`it`/`expect`/`vi` toolchain across both `backend/` and `frontend/`. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `cookie` | `^2.0.2` | Parse `socket.handshake.headers.cookie` on backend | Always for Socket.IO JWT cookie auth. Express's `cookie-parser` middleware does not execute on Socket.IO handshake requests; `cookie.parse()` extracts the HTTP-only JWT cookie inside `io.use()`. Ships its own `.d.ts` types (do **not** install deprecated `@types/cookie`). |
| `node:crypto` | Built-in (Node `v22.14.0`) | Rotating QR token generation/signing & course join codes | Always on backend. Use `randomBytes` / `randomInt` for unambiguous course join codes (e.g., 6–8 chars omitting `0/O`, `1/I/L`) and `createHmac` + `timingSafeEqual` (or opaque CSPRNG tokens) for rotating QR tokens with zero third-party dependency risk. |
| `react-router` | `^8.5.5` | Frontend SPA routing (Library Mode) | Always in `frontend/` for role-based routes (`/login`, `/teacher/...`, `/student/...`). Explicitly targets `react >= 19.2.7`; in v7+, DOM bindings (`BrowserRouter`, `Routes`, `Route`, `Link`) live directly in `react-router` without needing `react-router-dom`. |
| `tailwindcss` + `@tailwindcss/vite` | `^4.3.5` | Utility-first styling for dashboard & mobile scanner UI | Recommended for building responsive mobile camera views and teacher projection layouts quickly. `@tailwindcss/vite` `4.3.5` natively supports `vite ^8` with CSS-first `@import "tailwindcss";` and zero `tailwind.config.js` boilerplate. |
| `lucide-react` | `^1.96.0` | UI icons (camera, QR, check-in, download, lock) | Recommended lightweight tree-shakable SVG icon set supporting React 19 (`^19.0.0`). |
| Native `fetch` | Browser built-in | Frontend REST API client | Always for API calls from React (`credentials: 'include'`) via Vite's `/api` dev proxy. No `axios` needed for JSON/CSV endpoints. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| `supertest` (`^7.3.2`) + `@types/supertest` (`^7.2.1`) | Backend HTTP & cookie-auth integration testing | Imports `app` from `backend/src/app.ts` directly without binding a TCP port. Supports `.agent()` for persisting HTTP-only JWT cookies across login -> enroll -> scan -> CSV export test flows. |
| `mongodb-memory-server` (`^12.1.0`) | Isolated in-memory MongoDB for backend tests | Verifies real Mongoose schemas, compound unique indexes (1-scan-per-session deduplication), and aggregation queries without hitting a shared dev database. |
| `@testing-library/react` (`^16.3.3`) + `@testing-library/dom` (`^10.4.2`) | React 19 component & hook testing | v16.3.3 supports React 19 (`^18.0.0 \|\| ^19.0.0`). Note `@testing-library/dom` is a required explicit peer dependency in v16+. |
| `@testing-library/jest-dom` (`^8.0.0`) + `@testing-library/user-event` (`^14.6.15`) | DOM assertions & realistic user interactions | `@testing-library/jest-dom` `8.0.0` explicitly pairs with `vitest >=5 <6`. Import `@testing-library/jest-dom/vitest` in `setupTests.ts`. |
| `jsdom` (`^31.3.0`) | Browser DOM shim for frontend Vitest suites | Prefer `jsdom` over `happy-dom` for this app because QR scanner/SVG/MediaDevices mocks rely on stricter Web API fidelity. |

## Installation

This repository uses independent `backend/` and `frontend/` npm packages (no root workspace). Install into each workspace separately:

### Backend (`cd backend`)

```bash
# Supporting runtime dependencies
npm install csv-stringify cookie

# Dev / testing dependencies
npm install -D vitest supertest @types/supertest mongodb-memory-server
```

### Frontend (`cd frontend`)

```bash
# Core feature dependencies
npm install qrcode.react @yudiel/react-qr-scanner socket.io-client react-router lucide-react

# Styling (Vite 8 plugin + Tailwind v4)
npm install -D tailwindcss @tailwindcss/vite

# Testing dependencies
npm install -D vitest jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom @testing-library/user-event
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| `qrcode.react` (`^4.2.0`) | `react-qr-code` (`^2.2.0`) or `qrcode` (`^1.5.4`) | Use `react-qr-code` if you want an even smaller SVG-only wrapper (`react: *`). Use `qrcode` (`1.5.4`) only if you need server-side PNG/DataURL generation for email attachments or PDFs. |
| `@yudiel/react-qr-scanner` (`^2.6.0`) | `qr-scanner` (`^1.4.2`) | Use `qr-scanner` if you need maximum control over a custom `<video>` element and Web Worker decoding with zero React wrapper abstractions, and are willing to write your own React 19 lifecycle/camera-permission hook and Vite worker config. |
| `@yudiel/react-qr-scanner` (`^2.6.0`) | `html5-qrcode` (`^2.3.9`) | Use `html5-qrcode` only if you require built-in image-file upload decoding alongside live camera scanning and build a strict `useEffect` cleanup wrapper to prevent React 19 `StrictMode` double-camera locks. |
| `csv-stringify` (`^6.9.0`) | `@json2csv/plainjs` (`^7.0.8`) | Use `@json2csv/plainjs` if you want declarative nested JSON-to-column field transforms, provided you add a custom sanitizer for leading `=`, `+`, `-`, `@`, `\t`, `\r` characters. |
| `vitest` (`^5.1.2`) on backend | `node:test` via `tsx --test` | Use `node:test` (`tsx --test`) if you strictly want zero extra backend devDependencies for lightweight smoke tests (as drafted in `docs/superpowers/plans/2026-12-25-backend-health-check.md`). Standardize on `vitest` once integration suites with `supertest` + `mongodb-memory-server` begin. |
| `jsdom` (`^31.3.0`) | `happy-dom` (`^21.0.4`) | Switch to `happy-dom` if frontend test execution speed becomes a bottleneck and component tests do not hit unimplemented SVG/MediaDevices DOM APIs. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `react-qr-reader` (`3.0.0-beta-1`) | Unmaintained; `peerDependencies` are locked to React `^16.8.0 \|\| ^17.0.0`, causing `ERESOLVE` install failures and runtime hook/ref crashes on React 19 and Vite 8. | `@yudiel/react-qr-scanner` (`^2.6.0`) |
| `react-router-dom` (`7.x`) alongside `react-router` (`8.x`) | Redundant compatibility package; `react-router` v7+ merged DOM bindings into the core package, and `react-router` `8.5.5` is the current React `>=19.2.7` release. | `react-router` (`^8.5.5`) |
| `@types/cookie` (`1.0.0`) | Explicitly deprecated on npm (`cookie` `2.0.2` ships native TypeScript definitions). | `cookie` (`^2.0.2`) alone |
| Naive CSV string joining (`row.join(',')`) or legacy `json2csv` v5 | Breaks on commas/quotes/newlines in student names or course titles and leaves exports vulnerable to OWASP CSV/Formula Injection in Excel/Sheets; `json2csv` v5 is superseded. | `csv-stringify` (`^6.9.0`) with `escape_formulas: true` |
| `jest` / `ts-jest` | High configuration friction with `"module": "nodenext"` ESM, TypeScript `verbatimModuleSyntax`, Vite 8 Rolldown, and React 19. | `vitest` (`^5.1.2`) |
| `socket.handshake.auth.token` via `localStorage` | Forces storing JWTs in `localStorage` (exposed to XSS) and bypasses the app's HTTP-only cookie security model. | `cookie.parse(socket.handshake.headers.cookie)` + `withCredentials: true` |
| Server-side QR image streaming over Socket.IO | Wastes CPU and socket bandwidth sending base64 PNGs every rotation interval when the client only needs a short token string. | Send `{ token, expiresAt }` and render `<QRCodeSVG>` via `qrcode.react` |

## Stack Patterns by Variant

### Variant 1: Backend `NodeNext` ESM + Strict TypeScript (`backend/tsconfig.json`)
- **Rule:** `backend/tsconfig.json` enforces `"module": "nodenext"`, `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`, and `"verbatimModuleSyntax": true`.
- **Pattern:**
  - Always use `.js` extensions on relative imports (`import app from "./app.js"`) and `import type` for type-only imports.
  - Keep `tests/` excluded in `backend/tsconfig.json` (`"exclude": ["node_modules", "dist", "tests"]`) so `tsc` (`rootDir: "./src"`) does not fail compiling Vitest files into `dist/`.
  - Keep `backend/src/server.ts` loading `import "dotenv/config"` before importing `app` (or initialize `cors` after env load), because `backend/src/app.ts` currently evaluates `process.env.CLIENT_URL` at module load time.

### Variant 2: Frontend `erasableSyntaxOnly` + Vite 8 WASM/Proxy (`frontend/tsconfig.app.json`, `frontend/vite.config.ts`)
- **Rule:** `frontend/tsconfig.app.json` enables `"erasableSyntaxOnly": true` and `"verbatimModuleSyntax": true`.
- **Pattern:**
  - Never use TypeScript `enum` or constructor parameter properties in `frontend/src/`; use `as const` objects and union types (`type Role = "teacher" | "student"`).
  - Configure `server.proxy` in `frontend/vite.config.ts` for both `/api` (`http://localhost:5000`) and `/socket.io` (`ws: true`) so same-origin cookies work seamlessly during local development without `SameSite=None; Secure` headaches.
  - Because `@yudiel/react-qr-scanner` pulls in `barcode-detector` -> `zxing-wasm`, test `npm run build` and camera scanning early; if Vite 8's dev optimizer triggers pre-bundle reloads or WASM path misses, configure `optimizeDeps: { include: ["barcode-detector", "zxing-wasm/reader"] }` (or `exclude: ["barcode-detector"]`) in `vite.config.ts`.
  - Browser camera access (`getUserMedia`) requires HTTPS in production (`http://localhost` is treated as a secure context during local development).

### Variant 3: Backend Test Isolation with `mongodb-memory-server`
- **Pattern:** Separate Express `app` (`backend/src/app.ts`) from HTTP server binding (`backend/src/server.ts`) so `supertest` tests run without port collisions. Configure Vitest backend tests with `--file-parallelism=false` (or per-worker database names) and close `mongoose.connection` + `mongoServer.stop()` in `afterAll` to prevent hanging handles.

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `react@19.3.1` + `react-dom@19.3.1` | `qrcode.react@4.2.0` | `qrcode.react` added React 19 peer support in `4.2.0`. |
| `react@19.3.1` + `react-dom@19.3.1` | `@yudiel/react-qr-scanner@2.6.0` | PeerDeps explicitly allow `^17 \|\| ^18 \|\| ^19`. |
| `react@19.3.1` + `react-dom@19.3.1` | `react-router@8.5.5` | PeerDeps require `react >= 19.2.7` and `@types/react >= 19.2.0` (installed `@types/react@^19.3.4`). |
| `react@19.3.1` + `react-dom@19.3.1` | `@testing-library/react@16.3.3` | Requires `@testing-library/dom@^10.0.0` (`10.4.2`) as an explicit peer dependency. |
| `vite@8.4.5` | `vitest@5.1.2` | `vitest@5.1.2` peerDeps include `vite: ^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0` and `@types/node: ^22.0.0 \|\| >=24.0.0`. |
| `vitest@5.1.2` | `@testing-library/jest-dom@8.0.0` | `jest-dom@8.0.0` peerDeps require `vitest: >=5 <6`. |
| `vite@8.4.5` | `@tailwindcss/vite@4.3.5` | PeerDeps explicitly include `vite: ^5.2.0 \|\| ^6 \|\| ^7 \|\| ^8`. |
| `socket.io@4.8.4` (backend) | `socket.io-client@4.8.4` (frontend) | Matching `4.8.4` major/minor/patch ensures Engine.IO v4 handshake parity. |
| `express@5.3.0` | `supertest@7.3.2` + `@types/supertest@7.2.1` | Works directly with `app` export; Express 5 natively forwards async route rejections to error middleware. |

## Sources

- **Live npm registry metadata (`npm view`)** — verified exact versions, `peerDependencies`, `exports`, and deprecation notices on 2026-12-25 (`qrcode.react@4.2.0`, `@yudiel/react-qr-scanner@2.6.0`, `barcode-detector@3.2.6`, `zxing-wasm@3.1.9`, `socket.io-client@4.8.4`, `csv-stringify@6.9.0`, `cookie@2.0.2`, `@types/cookie@1.0.0` [deprecated], `vitest@5.1.2`, `supertest@7.3.2`, `mongodb-memory-server@12.1.0`, `@testing-library/react@16.3.3`, `@testing-library/jest-dom@8.0.0`, `jsdom@31.3.0`, `react-router@8.5.5`, `tailwindcss@4.3.5`, `@tailwindcss/vite@4.3.5`, `lucide-react@1.96.0`, `react-qr-reader@3.0.0-beta-1`).
- **Web documentation & community verification (`WebSearch`, MEDIUM confidence)** — verified `qrcode.react` v4.2.0 React 19 support, `@yudiel/react-qr-scanner` iOS Safari `BarcodeDetector`/`zxing-wasm` fallback & `StrictMode` camera considerations, `csv-stringify` `escape_formulas: true` OWASP mitigation, `cookie.parse` in Socket.IO `io.use()` middleware, `react-router` core DOM consolidation, `@tailwindcss/vite` Vite 8 setup, and `vitest` + `mongodb-memory-server` + `jsdom` patterns.
- **Workspace inspection** — verified exact installed versions and TypeScript compiler constraints in `backend/package.json`, `backend/tsconfig.json`, `frontend/package.json`, `frontend/tsconfig.app.json`, `frontend/vite.config.ts`, `backend/src/app.ts`, and `backend/src/server.ts`.

---
*Stack research for: QR-Based Smart Attendance System*
*Researched: 2026-12-25*
