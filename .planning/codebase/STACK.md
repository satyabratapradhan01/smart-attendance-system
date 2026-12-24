---
last_mapped_commit: f93ce72821677cb0ab272f5558fdbaf1724ea235
last_mapped_at: 2026-12-25
---
# Technology Stack

**Analysis Date:** 2026-12-25

## Languages

**Primary:**
- TypeScript - Used across both workspaces:
  - Backend: `typescript` `^7.1.2` in `backend/package.json` (`strict: true`, `module: "nodenext"`, `target: "esnext"` in `backend/tsconfig.json`).
  - Frontend: `typescript` `~6.0.3` in `frontend/package.json` (`target: "es2023"`, `module: "esnext"`, `jsx: "react-jsx"` in `frontend/tsconfig.app.json`).

**Secondary:**
- HTML5 / CSS3 - Entry shell and styling in `frontend/index.html`, `frontend/src/index.css`, and `frontend/src/App.css`.
- JavaScript (ESM) - Tooling configuration in `frontend/eslint.config.js` (`"type": "module"` in both `backend/package.json` and `frontend/package.json`).

## Runtime

**Environment:**
- Node.js `v22.14.0` (verified in workspace environment; `@types/node` `^26.6.12` in `backend/package.json` and `frontend/package.json`).
- Browser DOM (`ES2023` + `DOM` libs configured in `frontend/tsconfig.app.json`).

**Package Manager:**
- npm `10.9.2` with independent workspaces (`backend/` and `frontend/`, no root `package.json`).
- Lockfile: Present in both workspaces (`backend/package-lock.json`, `frontend/package-lock.json`).

## Frameworks

**Core:**
- Express `^5.3.0` (`backend/package.json`) - HTTP server framework configured in `backend/src/app.ts` (`GET /api/health` route active; server listener in `backend/src/server.ts` is currently commented out with placeholder code).
- React `^19.3.1` & React DOM `^19.3.1` (`frontend/package.json`) - UI library mounted in `frontend/src/main.tsx` and `frontend/src/App.tsx`.

**Testing:**
- Not configured - `backend/package.json` defines `"test": "echo \"Error: no test specified\" && exit 1"` and `frontend/package.json` has no test script. (An implementation plan in `docs/superpowers/plans/2026-12-25-backend-health-check.md` proposes Node's built-in `node:test` via `tsx --test`, not yet implemented.)

**Build/Dev:**
- Vite `^8.4.5` with `@vitejs/plugin-react` `^6.3.1` (`frontend/package.json`, `frontend/vite.config.ts`) - Frontend dev server, HMR, and production bundler (`tsc -b && vite build`).
- Vite DevTools (`@vitejs/devtools` `^0.9.2`, `@vitejs/devtools-rolldown` `^0.9.2`, `@vitejs/devtools-vite` `^0.9.2`) - Enabled for `apply: 'serve'` in `frontend/vite.config.ts`.
- `tsx` `^4.23.16` (`backend/package.json`) - TypeScript watch runner (`tsx watch src/server.ts`).
- ESLint `^10.17.0` with `@eslint/js` `^10.0.1`, `typescript-eslint` `^8.76.0`, `eslint-plugin-react-hooks` `^7.1.1`, `eslint-plugin-react-refresh` `^0.5.8`, and `globals` `^17.15.0` (`frontend/eslint.config.js`).

## Key Dependencies

**Critical (Installed in `backend/package.json`):**
- `mongoose` `^9.13.6` - MongoDB ODM (installed; not yet imported in `backend/src/`).
- `socket.io` `^4.8.4` - Real-time WebSocket transport (installed; not yet imported in `backend/src/`).
- `jsonwebtoken` `^9.0.3` (`@types/jsonwebtoken` `^9.0.10`) - JWT signing/verification (installed; not yet imported in `backend/src/`).
- `bcryptjs` `^3.0.3` (`@types/bcryptjs` `^2.4.6`) - Password hashing (installed; not yet imported in `backend/src/`).
- `zod` `^4.6.7` - Schema validation (installed; not yet imported in `backend/src/`).

**Infrastructure (Backend Middleware & Config in `backend/package.json`):**
- `helmet` `^9.0.0` - Security headers middleware, actively registered in `backend/src/app.ts`.
- `cors` `^2.8.6` (`@types/cors` `^2.8.19`) - Cross-origin resource sharing middleware, actively registered in `backend/src/app.ts`.
- `dotenv` `^18.0.10` - Environment variable loader (present in `backend/package.json`; commented out in `backend/src/server.ts`).
- `cookie-parser` `^1.4.7` (`@types/cookie-parser` `^1.4.10`) - Cookie parsing middleware (installed; not yet imported in `backend/src/`).
- `express-rate-limit` `^8.7.6` - Request rate limiting middleware (installed; not yet imported in `backend/src/`).

## Configuration

**Environment:**
- `backend/.env` file is present and excluded from version control in `backend/.gitignore` (contains environment configuration).
- Referenced environment variables in source: `CLIENT_URL` in `backend/src/app.ts` (`cors({ origin: process.env.CLIENT_URL, credentials: true })`), and `PORT` (commented out fallback `5000`) in `backend/src/server.ts`.
- Frontend uses Vite environment defaults; no `.env` files exist in `frontend/`.

**Build:**
- Backend TypeScript configuration: `backend/tsconfig.json` compiles `src/` to `dist/` with `module: "nodenext"`, `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true`, and `sourceMap: true`. Note: `backend/package.json` also contains a non-standard top-level `compilerOptions`/`include`/`exclude` block outside `tsconfig.json`.
- Frontend TypeScript configuration: `frontend/tsconfig.json` uses project references to `frontend/tsconfig.app.json` (app source in `frontend/src/`) and `frontend/tsconfig.node.json` (`frontend/vite.config.ts`), both enabling `erasableSyntaxOnly: true`, `verbatimModuleSyntax: true`, `noUnusedLocals: true`, and `noUnusedParameters: true`.
- Frontend Vite configuration: `frontend/vite.config.ts` applies `@vitejs/plugin-react` and serve-only `devtools`.

## Platform Requirements

**Development:**
- Node.js `v22.x` and npm `10.x`.
- Two separate dev processes: `npm run dev` in `backend/` (`tsx watch src/server.ts`) and `npm run dev` in `frontend/` (`vite`).
- Local or remote MongoDB instance once `mongoose` connection logic is wired.

**Production:**
- Node.js runtime executing compiled backend build (`npm run build && npm start` -> `node dist/server.js` in `backend/package.json`).
- Static asset hosting for frontend Vite build output (`npm run build` -> `frontend/dist/`).

---

*Stack analysis: 2026-12-25*
