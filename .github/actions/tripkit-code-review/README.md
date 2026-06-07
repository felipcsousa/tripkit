# TripKit Code Review

In-house fork of [`tarmojussila/minimax-code-review`](https://github.com/tarmojussila/minimax-code-review) `@v0.4.0`, vendored as a composite GitHub Action under `.github/actions/tripkit-code-review/`.

## Why this fork exists

The upstream action hardcodes a 5-minute HTTP timeout (`REQUEST_TIMEOUT_MS = 300_000`) that cannot be configured via inputs. PRs with large diffs (e.g. ~50K input characters with the TripKit system prompt) timed out on the MiniMax M3 model.

The fork makes that timeout configurable via the `REQUEST_TIMEOUT_MS` input, defaulting to **900000 ms (15 min)** — 3× the upstream default. No other functional changes.

## Divergences from upstream `@v0.4.0`

| File | Change |
|---|---|
| `action.yml` | Added `REQUEST_TIMEOUT_MS` input (default `900000`). `main:` now points to `src/index.js` (no bundle step). Renamed to `"TripKit Code Review"`. |
| `src/index.js` | Replaced the hardcoded `const REQUEST_TIMEOUT_MS = 300_000;` with `parseInt(core.getInput('REQUEST_TIMEOUT_MS'), 10) \|\| 900_000;`. All other logic untouched. |
| `package.json` | Renamed to `tripkit-code-review`, version bumped to `0.4.0-tripkit.1`, `main` points to `src/index.js`. |
| `LICENSE` | MIT preserved, attribution kept to Tarmo Jussila. |
| `README.md` | This file. |

Every other byte of `src/index.js` and `action.yml` is verbatim from upstream.

## How to sync with upstream

When upstream publishes a new tag worth picking up:

1. `git fetch upstream` (add `tarmojussila/minimax-code-review` as `upstream` remote if not already)
2. `git checkout main && git merge v0.X.Y` on a sync branch
3. Re-apply the divergence in `action.yml` and `src/index.js` (it's a one-line code change plus the new input)
4. Bump the `-tripkit.N` suffix in `package.json`
5. Open a PR with the diff against `main`

The diff is intentionally small and mechanical — easy to re-apply after each upstream release.

## Inputs

Inherits all upstream inputs (`MINIMAX_API_KEY`, `MINIMAX_MODEL`, `MINIMAX_SYSTEM_PROMPT`, `MINIMAX_REVIEWER_NAME`, `EXCLUDE_PATTERNS`, `MAX_DIFF_CHARS`, `GITHUB_TOKEN`) plus:

| Input | Required | Default | Description |
|---|---|---|---|
| `REQUEST_TIMEOUT_MS` | no | `900000` | MiniMax API HTTP timeout in milliseconds. |

## Usage

```yaml
- uses: ./.github/actions/tripkit-code-review
  with:
    MINIMAX_API_KEY: ${{ secrets.MINIMAX_API_KEY }}
    MINIMAX_MODEL: MiniMax-M3
    REQUEST_TIMEOUT_MS: 900000   # optional, matches default
    MINIMAX_SYSTEM_PROMPT: |
      ...
```

The TripKit workflow lives at `.github/workflows/code-review.yml` and is the canonical reference.
