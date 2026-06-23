# TripKit Code Review

In-house fork of [`tarmojussila/minimax-code-review`](https://github.com/tarmojussila/minimax-code-review) `@v0.4.0`, vendored as a composite GitHub Action under `.github/actions/tripkit-code-review/`.

## Why this fork exists

The upstream action hardcodes a 5-minute HTTP timeout (`REQUEST_TIMEOUT_MS = 300_000`) that cannot be configured via inputs. PRs with large diffs (e.g. ~50K input characters with the TripKit system prompt) timed out on the MiniMax M3 model.

The fork makes that timeout configurable via the `REQUEST_TIMEOUT_MS` input, defaulting to **900000 ms (15 min)** — 3× the upstream default. It also adds retry-with-backoff, an external system-prompt file, configurable chunk + META prompt templates, input validation, and a test suite.

## Divergences from upstream `@v0.4.0`

| File | Change |
|---|---|
| `action.yml` | Added inputs: `MINIMAX_API_URL`, `MINIMAX_SYSTEM_PROMPT_FILE`, `MINIMAX_CHUNK_PROMPT`, `MINIMAX_META_PROMPT`, `REQUEST_TIMEOUT_MS`, `RETRY_ATTEMPTS`, `RETRY_BACKOFF_MS`. Renamed to `"TripKit Code Review"`. |
| `src/index.js` | Replaced hardcoded `REQUEST_TIMEOUT_MS` with input-driven. Reads `MINIMAX_SYSTEM_PROMPT` from a file when `MINIMAX_SYSTEM_PROMPT_FILE` is set. Added `RETRY_ATTEMPTS` / `RETRY_BACKOFF_MS` (linear backoff). Validates numeric inputs and warns on suspicious values (`MAX_DIFF_CHARS=0`, low `REQUEST_TIMEOUT_MS`, tiny `CHUNK_SIZE_CHARS`). Skips META merge when all chunk reviews are byte-identical. |
| `src/lib.js` | New: pure utility functions (`matchesPattern`, `filterFiles`, `buildDiff`, `splitIntoChunks`, `buildChunkPrompt`, `buildMetaPrompt`, `stripThinkBlock`, `sanitizeErrorBody`, `parsePositiveInt`). Re-exports chunk + META prompt templates as configurable strings with `{context}`, `{diff}`, `{N}`, `{reviews}` placeholders. |
| `src/api.js` | New: `callMiniMax` with retry-on-transient, AbortController timeout, sanitized error bodies, size and JSON-parse guards. Exports `getChangedFiles`. |
| `src/__tests__/` | New: Vitest tests for lib and api (40 tests). |
| `vitest.config.mjs` | New: Vitest config for the action. |
| `package.json` | Bumped to `0.5.0`. Added `vitest` devDep and `test` / `test:watch` scripts. |
| `dist/index.js` | ncc-built bundle of `src/index.js` plus `@actions/core`, `@actions/github`, and their transitive deps. Generated, not edited. |
| `dist/licenses.txt` | License attribution for all bundled deps. |
| `package-lock.json` | Regenerated to match `package.json` version. |
| `.gitignore` | Ignores `node_modules/` inside this action's directory. |
| `LICENSE` | MIT preserved, attribution kept to Tarmo Jussila. |
| `README.md` | This file. |

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `MINIMAX_API_KEY` | yes | — | MiniMax API key. Stored as a secret. |
| `MINIMAX_API_URL` | no | `https://api.minimaxi.chat/v1/chat/completions` | MiniMax API endpoint. Override for staging, mocks, or a different provider host. |
| `MINIMAX_MODEL` | no | `MiniMax-M2.5` | Model identifier. |
| `MINIMAX_SYSTEM_PROMPT` | no | generic expert reviewer | System prompt passed to the model. Used only when `MINIMAX_SYSTEM_PROMPT_FILE` is empty. |
| `MINIMAX_SYSTEM_PROMPT_FILE` | no | `""` | Path to a file (relative to repo root or absolute) containing the system prompt. Takes precedence over `MINIMAX_SYSTEM_PROMPT` when set. |
| `MINIMAX_CHUNK_PROMPT` | no | one-line-per-finding template | Template for the per-chunk review header. Supports placeholders: `{context}` (PR or chunk description), `{diff}` (rendered diff). |
| `MINIMAX_META_PROMPT` | no | merge-with-severity template | Template for the META merge call. Supports placeholders: `{N}` (number of partial reviews), `{reviews}` (formatted partial reviews). Defines the final review format. |
| `MINIMAX_REVIEWER_NAME` | no | `MiniMax Code Review` | Header text in the PR comment. |
| `EXCLUDE_PATTERNS` | no | `*.lock,package-lock.json,yarn.lock,pnpm-lock.yaml` | Comma-separated file patterns to exclude. Supports `*` (single segment) and `**` (any depth). |
| `MAX_DIFF_CHARS` | no | `0` (unlimited) | Max characters of diff per chunk. Set to `0` to skip the cap (warns at runtime). |
| `CHUNK_SIZE_CHARS` | no | `8000` | Max characters per chunk. Diffs larger than this are split into multiple parallel calls. |
| `CHUNK_PARALLEL` | no | `true` | Run chunk reviews in parallel via `Promise.allSettled`. Set to `false` for sequential. |
| `REQUEST_TIMEOUT_MS` | no | `900000` | Per-API-call timeout in milliseconds. |
| `RETRY_ATTEMPTS` | no | `2` | Attempts per API call (1 = no retry). Retries on 5xx, network errors, and timeouts. |
| `RETRY_BACKOFF_MS` | no | `2000` | Base backoff between retries. Multiplied by the attempt number (linear backoff). |
| `GITHUB_TOKEN` | no | `${{ github.token }}` | Token used to fetch PR files and post the review comment. |

## Outputs

The action has no `outputs:`. The only side effect is a single PR comment, created on first run and **updated in place** on subsequent runs (identified by the `<!-- minimax-code-review -->` marker in the body).

## How the chunked pipeline works

When the total diff exceeds `CHUNK_SIZE_CHARS` (default 8000 chars), the action:

1. **Splits** the filtered files into N chunks of ≤`CHUNK_SIZE_CHARS` each. Files are never broken across chunks — a single oversized file becomes its own chunk.
2. **Reviews each chunk** in parallel (or sequentially if `CHUNK_PARALLEL=false`) using the system prompt. Each chunk review uses the `MINIMAX_CHUNK_PROMPT` template. Partial failures are tolerated — if 1 of 5 chunks times out, the other 4 still produce partial reviews.
3. **Skips the META merge** when all partial reviews are byte-identical (rare but possible when chunks are tiny).
4. **Merges via META** if there are 2+ distinct partial reviews: a final API call receives all partial reviews and the `MINIMAX_META_PROMPT` template, and is asked to deduplicate findings, pick the worst verdict, and reorganize by severity.
5. **Falls back gracefully** if the META call fails: the action concatenates the partial reviews with a note that the META merge was unavailable.
6. **Strips <think> blocks** from the final review before posting (so chain-of-thought does not leak to the PR).
7. **Skips the pipeline entirely** when chunking isn't needed (single chunk): the review is the raw output, no META call.

This exists because the MiniMax API appears to cap chat completions at ~5 minutes server-side, and output generation scales with diff size. Chunking keeps each call's input and output small, and parallelism keeps total wall time low. The probe workflow (`.github/workflows/probe-m3-latency.yml`) measures M3 latency on small payloads.

## Retry behavior

By default, each API call (chunk and META) gets **2 attempts** (1 initial + 1 retry). Retries trigger on:

- HTTP 5xx and 429
- Network errors and timeouts (AbortError)
- Any other transient failure

Retries do **not** trigger on:

- HTTP 4xx (other than 429) — these are client errors and won't recover
- Size limit exceeded, invalid JSON, empty content — these are data-shape issues, not transient

Backoff is linear: `attempt × RETRY_BACKOFF_MS` (e.g. attempt 2 waits 2 × 2000ms = 4s by default).

## Error sanitization

Before any error body from the API is logged, it goes through `sanitizeErrorBody`:

- `Bearer <token>` → `Bearer [REDACTED]`
- `api_key: …`, `token: …`, `secret: …`, `password: …` values → redacted
- `http(s)://…` URLs → `[URL]`
- Collapsed whitespace and truncated to 200 chars

This prevents leaking credentials or internal endpoints into GitHub Actions logs.

## System prompt conventions

The system prompt is the most important input — it defines the review philosophy. The TripKit workflow loads it from `.github/prompts/code-review.md` (a dedicated file, not inlined in YAML) so the prompt can be iterated on without touching the workflow file.

The current TripKit prompt combines two lenses:
1. **Thermo-nuclear code quality** — structural simplification, abstraction quality, file-size discipline.
2. **TripKit product/security** — security, multi-tenancy, domain correctness, architecture boundaries, test coverage, UX/a11y.

Both lenses run together. The file is intentionally not embedded in the workflow YAML to keep the diff reviewable and to make prompt iteration a one-file change.

## Usage

The TripKit workflow lives at `.github/workflows/code-review.yml` and is the canonical reference. Minimal example:

```yaml
- uses: actions/checkout@v4
- name: TripKit Code Review
  uses: ./.github/actions/tripkit-code-review
  with:
    MINIMAX_API_KEY: ${{ secrets.MINIMAX_API_KEY }}
    MINIMAX_MODEL: MiniMax-M3
    MINIMAX_SYSTEM_PROMPT_FILE: .github/prompts/code-review.md
```

## Development

```bash
cd .github/actions/tripkit-code-review
npm install
npm test          # run Vitest once
npm run test:watch
npm run build     # rebuild dist/index.js
```

The `dist/` bundle must be rebuilt and committed whenever `src/` changes. The CI workflow does not rebuild — the bundle is the source of truth for the action.

## How to sync with upstream

When upstream publishes a new tag worth picking up:

1. `git fetch upstream` (add `tarmojussila/minimax-code-review` as `upstream` remote if not already)
2. `git checkout main && git merge v0.X.Y` on a sync branch
3. Re-apply the divergences in `action.yml`, `src/index.js`, `src/lib.js`, `src/api.js`
4. Bump the version in `package.json` (and regenerate `package-lock.json` via `npm install`)
5. **Rebuild the bundle** in the action's directory: `npm install && npm run build`
6. Open a PR with the diff against `main`

The diff is intentionally small and mechanical — easy to re-apply after each upstream release.
