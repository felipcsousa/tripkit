# Guara Cloud Performance — Stage A (RAM/CPU)

**Date:** 2026-06-30
**Branch:** `perf/guara-cloud-ram-cpu`
**Status:** Approved (Stage A only)
**Deployment target:** Guara Cloud, Node.js Buildpack, `next start`

## Goal

Reduce the TripKit server's RAM and CPU footprint on Guara Cloud, proactively
(before growth forces it). The target plan is a "modesto" paid tier
(~512MB–1GB RAM, ~0.5–1 vCPU, single replica).

**Constraint:** keep the current Buildpack deploy model — no Dockerfile, no
`output: 'standalone'`, no change to the deploy artifact structure. All wins
must come from runtime + config tuning compatible with `next start`.

**Non-goal:** client-side bundle splitting, ISR/cache strategy, and Supabase
session tuning. Those are Stage B, evaluated separately after measuring Stage A.

## Current state (audit findings)

- `next.config.ts` is minimal: only `redirects()`. No image config, no
  `serverExternalPackages`, no `poweredByHeader`.
- The app uses **zero** `next/image` imports anywhere in `src/` or `app/`.
  Despite that, the production server still ships the Next image optimizer and
  `sharp` (a native module) is installed as a transitive dependency of `next`.
  On `next start`, the optimizer route exists and the sharp native binding can
  be loaded into the server process — pure waste for this app.
- No V8 heap cap is set. On a container with ~512MB–1GB, V8's default
  `--max-old-space-size` (derived from physical/host memory) lets the old
  generation grow far past the cgroup limit, so the only backpressure is the
  kernel OOM-killer. This is the single largest RAM risk and the cheapest fix.
- Middleware (`src/proxy.ts` → `updateSession`) is already efficient: the CSP
  string is built once at module load (`SECURITY_HEADERS` is a module-level
  const), not per request. Per-request work is just `createServerClient` +
  `auth.getClaims()` for non-public paths — inherent to the auth-guard pattern,
  untouched in Stage A.
- `lucide-react` is optimized automatically by Next 16 (default
  `optimizePackageImports` list), so adding it explicitly is a no-op.

## Design

Two files change. No behavior change for end users. No schema/env/RLS/microcopy
change.

### 1. V8 heap cap (the big RAM lever)

> **⚠️ REVERTED post-deploy.** This lever shipped in PR #28 and was reverted
> in a follow-up: idle RSS on Guara Cloud went **~99MB → ~197MB** after deploy.
> Root cause: Node 20 is **cgroup-aware** and already derives
> `--max-old-space-size` from the container's memory limit (that auto-tuned
> state was the 99MB baseline). The explicit `448` cap was *higher* than the
> auto-derived limit, so it **relaxed GC** and let garbage accumulate → higher
> steady-state RSS. The "V8 default is unbounded → OOM" premise below was
> wrong for a cgroup-aware Node on a constrained container. The section is
> kept for the record; do NOT re-add the cap without first measuring the
> auto-derived default and setting a value *below* it. See AGENTS.md
> (Hosting → Guara Cloud) for the standing rule.

`package.json` `start` script becomes:

```jsonc
"start": "NODE_OPTIONS='--max-old-space-size=448' next start"
```

Rationale:

- `--max-old-space-size=448` caps the V8 old generation at 448MB. Total RSS is
  roughly heap + ~150MB for the Next/Node runtime, native buffers, and stacks,
  so observed RSS lands near ~600MB — comfortably under a ~1GB ceiling with
  headroom for transient spikes.
- It is **the** mechanism that prevents the OOM-killer from being the only
  backpressure: V8 will GC harder instead of letting the heap drift into the
  cgroup limit and getting the process killed.
- It is set in the `start` script (not just the Guara dashboard) because the
  Buildpack runs `npm start`, so this is deterministic, version-controlled, and
  survives redeploys. It must be a V8 flag at process spawn — it cannot be set
  from application code at runtime.
- Tuning guidance: 448 targets a ~1GB container. If the actual plan ceiling is
  closer to 512MB, lower it to ~320–384 and measure with `guara` metrics
  (`guara` observability / CPU-memory). The value is the single knob to revisit
  once real RSS numbers are in.
- **POSIX-only target.** The inline `VAR=value cmd` syntax is POSIX shell. This
  is correct for both the Guara Linux Buildpack and the dev's macOS (`npm`
  runs scripts via `/bin/sh`). There is no Windows deploy or Windows dev path,
  so `cross-env` is intentionally NOT added — it would be a dependency for a
  target that does not exist (YAGNI). If a Windows run target is ever added,
  switch to `cross-env` at that time.
- **Entrypoint contract (why this isn't "silently bypassed").** The cap takes
  effect because the Guara Node Buildpack launches the app via `npm start`
  (AGENTS.md: "Buildpack relies on start for server-side Node applications"),
  so the inline `NODE_OPTIONS` is in the spawned process's environment. It is
  preferred over a dashboard-only env var because it is version-controlled and
  guarded by the regression test in `perf-config.test.ts`; deploy-env-only
  would lose both. If the deploy model ever changes to launch `next start`
  directly (process manager / Dockerfile), the inline flag would be bypassed —
  in that case set `NODE_OPTIONS=--max-old-space-size=448` as a deploy-side env
  var instead. (Post-deploy signal that the cap isn't applied: RSS is uncapped
  under load in `guara` metrics.)

### 2. Disable image optimization (sharp never loaded)

`next.config.ts` gains:

```jsonc
images: { unoptimized: true }
```

Rationale:

- The app has no `next/image` consumers, so the optimizer provides no value.
- `unoptimized: true` makes Next bypass the optimizer route entirely, so
  `sharp` (native, ~tens of MB RSS when loaded, plus a worker pool) is never
  required into the server process.
- Zero behavior change: static assets in `public/` are served as-is and are
  unaffected by this flag; the flag only affects `next/image` behavior.

### 3. Disable X-Powered-By header (incidental hygiene)

`next.config.ts` gains:

```jsonc
poweredByHeader: false
```

This is not a RAM/CPU win — it is a trivial, same-file hygiene change that
stops advertising the framework. Included because it touches the same config
and is risk-free; it could be dropped if a strictly-perf PR is preferred.

## What is explicitly NOT in Stage A

- `output: 'standalone'` / custom Dockerfile — ruled out by the Buildpack
  constraint.
- `experimental.optimizePackageImports` — `lucide-react` is already
  auto-optimized by Next 16; no other dep in the tree is a large barrel that
  would benefit.
- `serverExternalPackages: ["sharp"]` — redundant once `unoptimized: true`
  guarantees sharp is never required.
- CSP memoization / middleware rework — already optimal.
- ISR, `fetchCache`, keepAlive agents, `next/dynamic` code-splitting — Stage B.

## Verification

- `npm run lint && npm run typecheck && npm run test` pass.
- `npm run build` succeeds (confirms the config edits are valid for production).
- `npm run start` boots locally and serves a page. Concretely: start on an
  isolated port (`PORT=3999 npm run start`) and assert `GET /login` returns
  `200` — `/login` is a statically-prerendered route (no Supabase env needed),
  so a 200 confirms both that the `NODE_OPTIONS='--max-old-space-size=448'`
  flag is accepted by Node at spawn and that `next start` serves traffic.
- Manual: `process.memoryUsage()` / `--inspect` spot-check that the heap
  respects the cap is optional; the authoritative read is Guara Cloud metrics
  after deploy.

## Risk

Very low. Both edits are additive config + a documented env flag. No request
path, schema, RLS, or microcopy changes. Worst case: the heap cap is too low
for a real traffic spike → request latency rises as GC works harder, which is
strictly better than an OOM-kill and is tunable via the single `start` value.
