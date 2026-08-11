/**
 * Cycle 3 — T26 (`payment_installments.created_by`) textual contract test.
 *
 * The migration `supabase/migrations/20260810100010_payment_installments_created_by.sql`
 * adds a nullable `created_by uuid` column to `public.payment_installments`
 * that references `public.profiles(id)`. The migration is committed only —
 * there is no `supabase db push` in the agent's contract — so the
 * assertions below are textual, reading the migration text and matching
 * against the required SQL primitives.
 *
 * Live-Postgres verification (L-PG queue):
 *   - `select column_name, is_nullable, data_type from information_schema.columns
 *      where table_schema = 'public' and table_name = 'payment_installments'
 *      and column_name = 'created_by';` returns `created_by | YES | uuid`.
 *   - `\d public.payment_installments` shows the FK to `public.profiles(id)`.
 *   - Inserting a row with `created_by = <auth.uid()>` succeeds; inserting
 *     with `created_by = <nonexistent uuid>` fails with the FK error.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100010_payment_installments_created_by.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 3 — T26 payment_installments.created_by migration", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  describe("column definition", () => {
    it("adds the column on payment_installments (idempotent via `if not exists`)", () => {
      // The cycle 1 + cycle 2 migrations follow the `if not exists`
      // pattern so re-running the migration is safe. The textual
      // contract must mirror it.
      expect(sql).toMatch(
        /alter\s+table\s+public\.payment_installments\s+add\s+column\s+if\s+not\s+exists\s+created_by/,
      )
    })

    it("declares the column as a uuid (FK target profiles.id)", () => {
      expect(sql).toMatch(
        /add\s+column\s+if\s+not\s+exists\s+created_by\s+uuid/,
      )
    })

    it("declares the FK to public.profiles(id)", () => {
      // The references clause enforces the FK at the schema level —
      // bad profile ids get rejected on insert without a runtime check.
      expect(sql).toMatch(
        /created_by\s+uuid\s+references\s+public\.profiles\s*\(\s*id\s*\)/,
      )
    })
    it("does NOT mark the column NOT NULL (legacy rows must stay NULL)", () => {
      // The plan documents the backfill gap: the audit can't
      // retroactively attribute historical rows. Forcing NOT NULL
      // would mean dropping legacy rows on apply.
      expect(sql).not.toMatch(/created_by\s+uuid\s+references\s+public\.profiles\s*\(\s*id\s*\)\s+not\s+null/i)
      // Also reject a follow-up ALTER that adds NOT NULL — the
      // migration must not attempt to backfill or constrain.
      expect(sql).not.toMatch(/alter\s+column\s+created_by[\s\S]*?not\s+null/i)
    })
  })

  describe("documentation", () => {
    it("documents the column with a comment explaining the attribution/note split", () => {
      // The comment is a "documentation as code" hint that downstream
      // tools (linters, docs generators) can grep. The plan documents
      // the explicit text it should carry.
      expect(sql).toMatch(/comment\s+on\s+column\s+public\.payment_installments\.created_by/)
    })
  })
})
