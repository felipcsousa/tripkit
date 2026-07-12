# Payment collection flow execution journal

- 2026-07-12: Resumed from the existing `c0f13f4` selector commit and kept the prepared design/spec files untouched.
- 2026-07-12: Added `RegisterInstallmentPayment` as the single mutation/confirmation owner. The legacy Receivables dialog remains a presentational compatibility adapter.
- 2026-07-12: The drawer uses the domain selector with a local Sao Paulo date, exposes one next-payment action, and keeps pending/settled schedule history behind disclosures.
- 2026-07-12: Receivables period selection is URL-owned through the Next.js `searchParams: Promise<...>` page prop. Unknown or repeated values fall back to `month`.
- 2026-07-12: The authenticated browser dogfood could not proceed because this worktree has no reusable `.dogfood/auth-state.json` and no credentials were supplied. The logged-out login surface was captured as evidence; automated coverage remains green.
