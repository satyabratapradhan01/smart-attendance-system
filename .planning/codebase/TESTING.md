---
last_mapped_commit: f93ce72821677cb0ab272f5558fdbaf1724ea235
last_mapped_at: 2026-12-25
---
# Testing Patterns

**Analysis Date:** 2026-12-25

## Test Framework

**Runner:**
- Backend: Not yet configured in code. `backend/package.json` currently defines `"test": "echo \"Error: no test specified\" && exit 1"`.
  - Planned setup documented in `docs/superpowers/plans/2026-12-25-backend-health-check.md`: Node.js built-in `node:test` runner executed via `tsx --test tests` (`tsx` `^4.23.16` is already installed in `backend/package.json` `devDependencies`).
- Frontend: Not configured. `frontend/package.json` has no `test` script and no test runner (`vitest`, `jest`, etc.) in `devDependencies`.

**Assertion Library:**
- Backend (planned): `node:assert/strict` (`docs/superpowers/plans/2026-12-25-backend-health-check.md`).
- Frontend: Not configured.

**Run Commands:**
```bash
# Backend (from backend/)
npm test               # Currently exits 1 ("Error: no test specified"); planned: tsx --test tests
npm run type-check     # Runs tsc --noEmit (existing verification command)
npm run build          # Runs tsc (existing build check)

# Frontend (from frontend/)
npm run lint           # Runs eslint .
npm run build          # Runs tsc -b && vite build
```

## Test File Organization

**Location:**
- No test files (`*.test.*` or `*.spec.*`) currently exist anywhere in `backend/` or `frontend/`.
- Backend (planned in `docs/superpowers/plans/2026-12-25-backend-health-check.md`): Separate `backend/tests/` directory outside `backend/src/`.
  - Requires `"exclude": ["node_modules", "dist", "tests"]` in `backend/tsconfig.json` because `backend/tsconfig.json` sets `"rootDir": "./src"` (note: `"exclude"` is currently placed erroneously inside `backend/package.json` rather than `backend/tsconfig.json`).

**Naming:**
- Backend (planned): `*.test.ts` (e.g., `backend/tests/health.test.ts`).

**Structure:**
```
backend/
├── src/
│   ├── app.ts
│   └── server.ts
└── tests/               # Planned test root (not yet created)
    └── health.test.ts   # Planned health endpoint & startup tests
```

## Test Structure

**Suite Organization:**
No tests exist in the repository yet. Per `docs/superpowers/plans/2026-12-25-backend-health-check.md`, backend integration tests should import the Express `app` directly from `../src/app.js` without booting `backend/src/server.ts`:

```typescript
// Planned pattern from docs/superpowers/plans/2026-12-25-backend-health-check.md
import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";

test("GET /api/health returns 200", async () => {
  const server = app.listen(0);
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const res = await fetch(`http://127.0.0.1:${address.port}/api/health`);
    assert.equal(res.status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
```

**Patterns:**
- Bind to ephemeral port `0` (`app.listen(0)`) so parallel or repeated runs never collide on `PORT`.
- Always close servers and kill spawned child processes inside `finally` blocks so `node:test` exits cleanly without open handles.
- Use `.js` relative import extensions (`../src/app.js`) to match `backend/tsconfig.json` `"module": "nodenext"`.

## Mocking

**Framework:** Not configured (`node:test` built-in `mock` available on Node.js when backend tests are added; no third-party mocking library installed).

**Patterns:**
- Not established yet.

**What to Mock:**
- Not established yet (liveness check in `backend/src/app.ts` has no database/external dependencies).

**What NOT to Mock:**
- Do not mock Express routing/middleware when testing HTTP endpoints in `backend/src/app.ts`; exercise real HTTP requests over `127.0.0.1` on an ephemeral port (`docs/superpowers/plans/2026-12-25-backend-health-check.md`).

## Fixtures and Factories

**Test Data:**
- None present.

**Location:**
- Not applicable.

## Coverage

**Requirements:** None enforced in `backend/` or `frontend/`.

**View Coverage:**
- Not configured.

## Test Types

**Unit Tests:**
- Not present.

**Integration Tests:**
- Not present yet; planned HTTP endpoint tests against `backend/src/app.ts` and process startup smoke test spawning `node --import tsx src/server.ts` (`docs/superpowers/plans/2026-12-25-backend-health-check.md`).

**E2E Tests:**
- Not used.

## Common Patterns

**Async Testing:**
- Use `async`/`await` with native `fetch` and `try ... finally` handle cleanup (`docs/superpowers/plans/2026-12-25-backend-health-check.md`).

**Error Testing:**
- Verify unsupported HTTP methods (e.g., `POST /api/health` returning `404` rather than `500`) against the live Express app (`docs/superpowers/plans/2026-12-25-backend-health-check.md`).

---

*Testing analysis: 2026-12-25*
