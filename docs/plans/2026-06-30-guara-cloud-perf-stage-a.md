# Guara Cloud Performance — Stage A Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Cut the TripKit server's RAM/CPU footprint on Guara Cloud by capping the V8 heap and disabling the unused image optimizer — without changing the Buildpack deploy model.

**Architecture:** Two config edits (a V8 flag in the `start` script, two flags in `next.config.ts`) plus one regression-guard test that pins the perf commitments so they cannot be silently reverted. No request path, schema, RLS, or microcopy changes.

**Tech Stack:** Next.js 16.2.6 (App Router, `next start`), Node 20, Vitest, Guara Cloud Node Buildpack.

**Design doc:** `docs/plans/2026-06-30-guara-cloud-perf-stage-a-design.md` (already committed at `740215c`).

**Worktree:** `/Users/felipesousa/Projetos/tripkit/.worktrees/perf-guara-cloud` — branch `perf/guara-cloud-ram-cpu`. Baseline: 188 files / 1245 tests passing.

---

## Conventions for this plan

- **All commands run from the worktree root** (`/Users/felipesousa/Projetos/tripkit/.worktrees/perf-guara-cloud`).
- **POSIX shell assumed.** The `start` script uses inline `VAR=value cmd` syntax. This is correct for the Guara Buildpack (Linux) and the dev's macOS; it would NOT work on Windows, which is out of scope.
- **Comments:** the codebase heavily documents non-obvious decisions (see `src/proxy.ts`, `src/integrations/supabase/middleware.ts`, `src/lib/env.ts`). One concise comment is added on the `images` flag because disabling image optimization is counterintuitive and a future dev might "helpfully" re-enable it. `poweredByHeader` is self-explanatory and stays uncommented.
- **The exact heap value (448) is tunable.** The guard test asserts a numeric cap exists, not the specific number, so future tuning won't break tests.

---

### Task 1: Guard and set the V8 heap cap in the `start` script

**Files:**
- Create: `src/lib/__tests__/perf-config.test.ts`
- Modify: `package.json` (`scripts.start`)

**Step 1: Write the failing test**

Create `src/lib/__tests__/perf-config.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

/**
 * Pins the Stage A performance commitments for Guara Cloud so a future
 * change cannot silently regress the RAM/CPU tuning. The flags guarded
 * here are easy to lose without anyone noticing. Rationale lives in
 * docs/plans/2026-06-30-guara-cloud-perf-stage-a-design.md.
 */
describe("Guara Cloud perf config (Stage A)", () => {
  it("caps the V8 heap via NODE_OPTIONS in the start script", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    ) as { scripts: { start?: string } }
    const start = pkg.scripts.start ?? ""
    expect(start).toContain("next start")
    // The exact value is tunable; what matters is that a cap exists.
    expect(start).toMatch(/--max-old-space-size=\d+/)
  })
})
```

**Step 2: Run the test to verify it fails**

Run: `npx vitest run src/lib/__tests__/perf-config.test.ts`
Expected: FAIL — `start` is currently `"next start"` and does not contain `--max-old-space-size`.

**Step 3: Make the edit**

In `package.json`, change the `start` script from:

```json
"start": "next start",
```

to:

```json
"start": "NODE_OPTIONS='--max-old-space-size=448' next start",
```

**Step 4: Run the test to verify it passes**

Run: `npx vitest run src/lib/__tests__/perf-config.test.ts`
Expected: PASS (1 test).

**Step 5: Commit**

```bash
git add src/lib/__tests__/perf-config.test.ts package.json
git commit -m "perf: cap V8 heap via NODE_OPTIONS in start script"
```

---

### Task 2: Disable the unused image optimizer and X-Powered-By

**Files:**
- Modify: `src/lib/__tests__/perf-config.test.ts` (append two tests)
- Modify: `next.config.ts`

**Step 1: Write the failing tests**

Append to the `describe` block in `src/lib/__tests__/perf-config.test.ts`, adding this import at the top of the file (after the existing imports):

```ts
import nextConfig from "../../../next.config"
```

And these two tests inside the `describe(...)` block, after the heap-cap test:

```ts
  it("disables image optimization so sharp is never loaded", () => {
    expect(nextConfig.images?.unoptimized).toBe(true)
  })

  it("disables the X-Powered-By header", () => {
    expect(nextConfig.poweredByHeader).toBe(false)
  })
```

**Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/__tests__/perf-config.test.ts`
Expected: FAIL — 2 new failures (`images?.unoptimized` is `undefined`; `poweredByHeader` is `undefined`). The heap-cap test still passes.

**Step 3: Make the edit**

Replace the entire contents of `next.config.ts` with:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app uses no `next/image`, so the built-in optimizer adds no value.
  // Disabling it means `sharp` (a native module) is never loaded into the
  // server process — a direct RSS saving on Guara Cloud. See
  // docs/plans/2026-06-30-guara-cloud-perf-stage-a-design.md.
  images: { unoptimized: true },
  poweredByHeader: false,
  async redirects() {
    return [
      // The customer directory route was renamed from /clientes to /travelers.
      // Keep these redirects so old bookmarks and external links keep working.
      { source: "/clientes", destination: "/travelers", permanent: true },
      { source: "/clientes/:id", destination: "/travelers/:id", permanent: true },
    ];
  },
};

export default nextConfig;
```

**Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/__tests__/perf-config.test.ts`
Expected: PASS (3 tests).

**Step 5: Commit**

```bash
git add src/lib/__tests__/perf-config.test.ts next.config.ts
git commit -m "perf: disable unused image optimizer and X-Powered-By header"
```

---

### Task 3: Full quality gate + production build verification

**Files:** none modified (verification only).

**Step 1: Lint**

Run: `npm run lint`
Expected: no errors.

**Step 2: Typecheck**

Run: `npm run typecheck`
Expected: no errors. (Confirms `nextConfig.images` / `poweredByHeader` typings are valid against `NextConfig`.)

**Step 3: Full test suite**

Run: `npm run test`
Expected: 189 files / 1249 tests passing (incl. the 4 perf-config guard tests in `src/lib/__tests__/perf-config.test.ts`).

**Step 4: Production build**

Run: `npm run build`
Expected: build succeeds. This confirms `images: { unoptimized: true }` and `poweredByHeader: false` are accepted by the production compiler and the route table is unchanged.

**Step 5: Manual boot check**

Run: `npm run start` (then Ctrl-C after it prints "Ready"/"started").
Expected: server boots without error — confirms the `NODE_OPTIONS='--max-old-space-size=448'` flag is accepted by Node at spawn. (If Node rejects the flag it will print a non-zero exit / "bad option"; a successful boot proves validity.)

**Step 6: No commit**

This task is verification-only. If anything fails, stop and report (per verification-before-completion: evidence before assertions). Do not commit a "fix" unless the failure is a real regression introduced by this branch.

---

## Done criteria

- Tasks 1 and 2 committed (two atomic `perf:` commits).
- Task 3 all green: lint, typecheck, test (189 files / 1249 tests passing), build, manual boot.
- A 4th guard test (`uses no next/image...`) was added to `perf-config.test.ts` during PR review, so the file holds 4 tests (Tasks 1–2 describe the first 3); the final full-suite count is 189 files / 1249 tests, not 1248.
- PR describes the two levers, references the design doc, and notes that real RSS/CPU validation happens post-deploy via `guara` metrics (the heap value 448 targets a ~1GB ceiling and may be tuned down to ~384 if the actual plan is closer to 512MB).
- Stage B (ISR/cache, keepAlive, client code-splitting) remains un-started, evaluated after measuring Stage A in production.

## Out of scope (do not do)

- `output: 'standalone'`, Dockerfile, or any change to the deploy artifact structure.
- `experimental.optimizePackageImports` — `lucide-react` is auto-optimized by Next 16.
- `serverExternalPackages: ["sharp"]` — redundant once `unoptimized: true` is set.
- Middleware/CSP changes — already optimal.
- Any Stage B item.
