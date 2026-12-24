---
last_mapped_commit: f93ce72821677cb0ab272f5558fdbaf1724ea235
last_mapped_at: 2026-12-25
---
# Codebase Structure

**Analysis Date:** 2026-12-25

## Directory Layout

```text
QR-BASED SMART ATTENDANCE SYSTEM/
├── .planning/                  # GSD project planning & codebase mapping artifacts
│   └── codebase/               # Generated codebase analysis docs (ARCHITECTURE.md, STRUCTURE.md)
├── backend/                    # Node.js + Express v5 + TypeScript API package
│   ├── dist/                   # Compiled JavaScript, declarations, and source maps (generated)
│   ├── node_modules/           # Backend dependencies (ignored)
│   ├── src/                    # Backend TypeScript source files
│   │   ├── app.ts              # Express application instance, middleware, and routes
│   │   └── server.ts           # Server bootstrap entrypoint (currently stubbed)
│   ├── .env                    # Backend environment variables (gitignored, secrets)
│   ├── .gitignore              # Ignores node_modules, dist, .env
│   ├── package.json            # Backend dependencies and scripts
│   ├── package-lock.json       # Backend dependency lockfile
│   └── tsconfig.json           # Backend TypeScript config (NodeNext ESM, strict)
├── docs/                       # Engineering specs and implementation plans
│   └── superpowers/
│       ├── plans/              # Step-by-step implementation plans
│       └── specs/              # Design specification documents
└── frontend/                   # React 19 + Vite + TypeScript SPA package
    ├── node_modules/           # Frontend dependencies (ignored)
    ├── public/                 # Static assets served verbatim at `/`
    │   ├── favicon.svg         # Site favicon
    │   └── icons.svg           # SVG icon sprite sheet referenced by `App.tsx`
    ├── src/                    # Frontend application source
    │   ├── assets/             # Bundled image/SVG assets imported by components
    │   ├── App.css             # Component styles for `App.tsx`
    │   ├── App.tsx             # Root React component
    │   ├── index.css           # Global base styles
    │   └── main.tsx            # React DOM mount entrypoint
    ├── .gitignore              # Ignores logs, node_modules, dist, *.local, editor files
    ├── eslint.config.js        # ESLint flat config for TS/React
    ├── index.html              # Vite HTML entrypoint (`#root`)
    ├── package.json            # Frontend dependencies and scripts
    ├── package-lock.json       # Frontend dependency lockfile
    ├── README.md               # Default Vite React + TypeScript template documentation
    ├── tsconfig.app.json       # TypeScript config for `frontend/src/`
    ├── tsconfig.json           # Solution-style TypeScript config referencing app & node configs
    ├── tsconfig.node.json      # TypeScript config for `frontend/vite.config.ts`
    └── vite.config.ts          # Vite bundler and React plugin config
```

## Directory Purposes

**`backend/`:**
- Purpose: Self-contained REST API and Socket.IO backend service.
- Contains: Express source (`backend/src/`), compiled output (`backend/dist/`), TypeScript config (`backend/tsconfig.json`), and npm manifest (`backend/package.json`).
- Key files: `backend/src/app.ts`, `backend/src/server.ts`, `backend/package.json`, `backend/tsconfig.json`.

**`backend/src/`:**
- Purpose: All backend TypeScript source modules compiled into `backend/dist/` (`rootDir: "./src"` in `backend/tsconfig.json`).
- Contains: Express application setup and process bootstrap.
- Key files: `backend/src/app.ts`, `backend/src/server.ts`.

**`frontend/`:**
- Purpose: Self-contained React + Vite single-page web application.
- Contains: HTML shell, Vite/TS/ESLint config, static public assets, and React source files.
- Key files: `frontend/index.html`, `frontend/vite.config.ts`, `frontend/package.json`, `frontend/eslint.config.js`.

**`frontend/src/`:**
- Purpose: Application UI source code bundled by Vite (`include: ["src"]` in `frontend/tsconfig.app.json`).
- Contains: React entry (`frontend/src/main.tsx`), root component (`frontend/src/App.tsx`), CSS stylesheets, and bundled assets (`frontend/src/assets/`).
- Key files: `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/App.css`.

**`frontend/public/`:**
- Purpose: Unbundled static files copied directly to the web root (`/`).
- Contains: `frontend/public/favicon.svg`, `frontend/public/icons.svg`.

**`docs/superpowers/`:**
- Purpose: Design specs (`docs/superpowers/specs/`) and implementation plans (`docs/superpowers/plans/`).
- Contains: `docs/superpowers/plans/2026-12-25-backend-health-check.md`, `docs/superpowers/specs/2026-12-25-backend-health-check-design.md`.

**`.planning/codebase/`:**
- Purpose: GSD codebase mapping documentation consumed by planning and execution workflows.
- Contains: `ARCHITECTURE.md`, `STRUCTURE.md` (and sibling focus documents).

## Key File Locations

**Entry Points:**
- `backend/src/server.ts`: Backend runtime entrypoint executed by `npm run dev` (`tsx watch src/server.ts`) and compiled to `backend/dist/server.js` for `npm start`.
- `frontend/index.html`: Browser HTML shell loading `/src/main.tsx`.
- `frontend/src/main.tsx`: React 19 `createRoot` mount entrypoint.

**Configuration:**
- `backend/package.json`: Backend scripts (`dev`, `build`, `start`, `type-check`, `test`) and dependencies.
- `backend/tsconfig.json`: Backend TypeScript compiler settings (`NodeNext`, `rootDir: "./src"`, `outDir: "./dist"`).
- `backend/.env`: Backend runtime environment variables (not committed; ignored by `backend/.gitignore`).
- `frontend/package.json`: Frontend scripts (`dev`, `build`, `lint`, `preview`) and dependencies.
- `frontend/vite.config.ts`: Vite build and dev-server plugin configuration.
- `frontend/tsconfig.json`: Root TypeScript project references pointing to `frontend/tsconfig.app.json` and `frontend/tsconfig.node.json`.
- `frontend/eslint.config.js`: Flat ESLint configuration for `**/*.{ts,tsx}`.

**Core Logic:**
- `backend/src/app.ts`: Express app instantiation, security middleware (`helmet`, `cors`), JSON parser, and `GET /api/health` route.
- `frontend/src/App.tsx`: Root React UI component.

**Testing:**
- Not yet created. Planned backend tests live in `backend/tests/` (outside `backend/src/` so `tsc` does not emit test files into `backend/dist/`).

## Naming Conventions

**Files:**
- Backend TypeScript modules: lowercase `camelCase` or single-word `.ts` (`app.ts`, `server.ts`).
- Frontend React components and CSS pairs: `PascalCase.tsx` paired with matching `PascalCase.css` (`App.tsx`, `App.css`); entry/global files use `camelCase` (`main.tsx`, `index.css`).
- Planning/spec docs: `YYYY-MM-DD-<topic>.md` in `docs/superpowers/plans/` and `YYYY-MM-DD-<topic>-design.md` in `docs/superpowers/specs/`.

**Directories:**
- Top-level packages and standard folders: lowercase (`backend/`, `frontend/`, `src/`, `public/`, `assets/`, `docs/`).

## Where to Add New Code

**New Backend API Feature (routes, controllers, models, middleware):**
- Express app wiring: register route mounts in `backend/src/app.ts`.
- Feature modules: place under `backend/src/` (e.g., `backend/src/routes/`, `backend/src/controllers/`, `backend/src/models/`, `backend/src/middleware/`, `backend/src/services/`, `backend/src/validators/`) so `tsc` (`rootDir: "./src"`) compiles them into `backend/dist/`.
- Remember to use `.js` extensions on all relative imports inside `backend/src/` (required by `module: "nodenext"`).
- Backend tests: place in `backend/tests/*.test.ts` and exclude `tests` from `backend/tsconfig.json` before running `npm run build` (`rootDir: "./src"` rejects `.ts` files outside `src/` unless excluded).

**New Frontend Feature / Component / Page:**
- Primary UI code: add under `frontend/src/` (e.g., `frontend/src/components/`, `frontend/src/pages/`, `frontend/src/services/`, `frontend/src/hooks/`) and wire into `frontend/src/App.tsx`.
- Static assets imported via ES modules: `frontend/src/assets/`.
- Unbundled static files referenced by absolute `/...` URL: `frontend/public/`.

**Utilities:**
- Backend shared helpers / Zod schemas / DB connection: `backend/src/utils/` or `backend/src/config/`.
- Frontend shared helpers / API client: `frontend/src/utils/` or `frontend/src/lib/`.

## Special Directories

**`backend/dist/`:**
- Purpose: Compiled JavaScript, `.d.ts` declarations, and source maps generated by `npm run build` (`tsc`) from `backend/src/`.
- Generated: Yes
- Committed: No (listed in `backend/.gitignore`)

**`backend/node_modules/` and `frontend/node_modules/`:**
- Purpose: Installed npm package trees for each package.
- Generated: Yes
- Committed: No (listed in `backend/.gitignore` and `frontend/.gitignore`)

**`frontend/dist/` (on build):**
- Purpose: Production static bundle emitted by `vite build`.
- Generated: Yes
- Committed: No (listed in `frontend/.gitignore`)

---

*Structure analysis: 2026-12-25*
