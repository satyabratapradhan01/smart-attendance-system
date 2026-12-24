---
last_mapped_commit: f93ce72821677cb0ab272f5558fdbaf1724ea235
last_mapped_at: 2026-12-25
---
# Coding Conventions

**Analysis Date:** 2026-12-25

## Naming Patterns

**Files:**
- Backend source modules: lowercase single-word or `camelCase` `.ts` files under `backend/src/` (`backend/src/app.ts`, `backend/src/server.ts`).
- Frontend React components: `PascalCase.tsx` paired with matching `PascalCase.css` (`frontend/src/App.tsx`, `frontend/src/App.css`).
- Frontend entrypoints and global styles: lowercase `.tsx` / `.css` (`frontend/src/main.tsx`, `frontend/src/index.css`).
- Design and plan docs: `YYYY-MM-DD-kebab-case.md` (`docs/superpowers/plans/2026-12-25-backend-health-check.md`, `docs/superpowers/specs/2026-12-25-backend-health-check-design.md`).

**Functions:**
- React components: `PascalCase` function declarations (`function App()` in `frontend/src/App.tsx`).
- Route handlers and inline callbacks: anonymous arrow functions (`(req, res) => { ... }` in `backend/src/app.ts`, `() => setCount((count) => count + 1)` in `frontend/src/App.tsx`).

**Variables:**
- Local state, instances, and asset imports: `camelCase` (`const app = express()` in `backend/src/app.ts`; `const [count, setCount] = useState(0)`, `heroImg`, `reactLogo`, `viteLogo` in `frontend/src/App.tsx`).
- Environment-derived configuration constants: `UPPER_SNAKE_CASE` (`const PORT = process.env.PORT || 5000` in `backend/src/server.ts`).

**Types:**
- Backend (`backend/tsconfig.json`) enforces strict type-checking: `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`, `"verbatimModuleSyntax": true`, `"isolatedModules": true`, `"noUncheckedSideEffectImports": true`.
- Frontend (`frontend/tsconfig.app.json`, `frontend/tsconfig.node.json`) enforces `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"erasableSyntaxOnly": true`, `"noFallthroughCasesInSwitch": true`, `"verbatimModuleSyntax": true`, `"isolatedModules": true`. Note that `"strict": true` is not enabled in `frontend/tsconfig.app.json` or `frontend/tsconfig.node.json`.
- Always use `import type` when importing TypeScript types across both packages because `"verbatimModuleSyntax": true` is active in `backend/tsconfig.json`, `frontend/tsconfig.app.json`, and `frontend/tsconfig.node.json`.

## Code Style

**Formatting:**
- No formatter config (`.prettierrc*`, `biome.json`, `.editorconfig`) exists in the repository; formatting conventions are package-specific:
  - Backend (`backend/src/app.ts`, `backend/src/server.ts`): 2-space indentation, double quotes (`"..."`), semicolons required.
  - Frontend (`frontend/src/App.tsx`, `frontend/src/main.tsx`, `frontend/eslint.config.js`, `frontend/vite.config.ts`): 2-space indentation, single quotes (`'...'`), no semicolons, trailing commas on multiline objects and function calls.

**Linting:**
- Frontend uses ESLint v10 flat config in `frontend/eslint.config.js` (`npm run lint` in `frontend/`):
  - Ignores `dist` via `globalIgnores(['dist'])`.
  - Applies `@eslint/js` `recommended`, `typescript-eslint` `recommended`, `eslint-plugin-react-hooks` `flat.recommended`, and `eslint-plugin-react-refresh` `vite` to `**/*.{ts,tsx}` with `globals.browser`.
- Backend has no ESLint configuration or `lint` script in `backend/package.json`. Quality checks run via `npm run type-check` (`tsc --noEmit`) and `npm run build` (`tsc`) in `backend/`.

## Import Organization

**Order:**
1. External packages (`express`, `cors`, `helmet` in `backend/src/app.ts`; `react`, `react-dom/client` in `frontend/src/App.tsx` and `frontend/src/main.tsx`).
2. Local modules and static assets (`./App.tsx` in `frontend/src/main.tsx`; `./assets/hero.png` in `frontend/src/App.tsx`).
3. Side-effect CSS imports (`./App.css` in `frontend/src/App.tsx`, `./index.css` before `./App.tsx` in `frontend/src/main.tsx`).

**Module Resolution & Extensions:**
- Backend (`backend/package.json` `"type": "module"`, `backend/tsconfig.json` `"module": "nodenext"`): Use explicit `.js` extensions on relative TypeScript imports (e.g., `import app from "./app.js"` in `backend/src/server.ts`).
- Frontend (`frontend/package.json` `"type": "module"`, `frontend/tsconfig.app.json` `"moduleResolution": "bundler"`, `"allowImportingTsExtensions": true`): Relative imports may include `.tsx`/`.ts` extensions (`import App from './App.tsx'` in `frontend/src/main.tsx`).

**Path Aliases:**
- None configured in `backend/tsconfig.json`, `frontend/tsconfig.app.json`, or `frontend/vite.config.ts`. Use relative paths.

## Error Handling

**Patterns:**
- Backend JSON endpoints follow a `{ success: boolean, message: string, ... }` payload shape (`res.status(200).json({ success: true, message: "Backend is running!" })` in `backend/src/app.ts`).
- No global Express error-handling middleware, `zod` validation middleware (despite `zod` `^4.6.7` in `backend/package.json`), or React error boundary exists yet.
- Frontend root mounting in `frontend/src/main.tsx` uses a non-null assertion (`document.getElementById('root')!`).

## Logging

**Framework:** `console` (`console.log`)

**Patterns:**
- No structured logging library is installed.
- Server lifecycle output uses `console.log` (`backend/src/server.ts`).

## Comments

**When to Comment:**
- Keep comments minimal; use inline comments only for non-obvious configuration choices (e.g., `// Remove this 'apply' property to enable devtools for build as well` in `frontend/vite.config.ts`) or section headers in JSONC config files (`backend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.node.json`).
- Avoid leaving commented-out implementation blocks in source files (currently present in `backend/src/server.ts`).

**JSDoc/TSDoc:**
- Not used in the current codebase.

## Function Design

**Size:** Keep modules and handlers focused and single-purpose (`backend/src/app.ts` is 22 lines; `frontend/src/main.tsx` is 10 lines).

**Parameters:** Use Express `(req, res)` handler signatures in `backend/src/app.ts` (prefix unused parameters with `_`, e.g., `_req`, when needed under `noUnusedParameters` or strict lint rules).

**Return Values:**
- Route handlers send HTTP responses directly via `res.status(...).json(...)` (`backend/src/app.ts`).
- React components return JSX fragments (`<>...</>`) or element trees (`frontend/src/App.tsx`).

## Module Design

**Exports:**
- Use `export default` for top-level app and component modules (`export default app` in `backend/src/app.ts`, `export default App` in `frontend/src/App.tsx`).
- Separate Express app configuration (`backend/src/app.ts`) from process/network bootstrapping (`backend/src/server.ts`) so the app can be imported without triggering `app.listen(...)`.

**Barrel Files:**
- Not used; import directly from module paths.

---

*Convention analysis: 2026-12-25*
