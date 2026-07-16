-- ============================================================================
-- Messaging — agency templates: context column, RLS rewrite, partial index
-- ----------------------------------------------------------------------------
-- Round-3 of the WhatsApp templates plan (Task 2). Builds on the table
-- created by 20260701150000_create_message_templates.sql and the length
-- CHECK / partial index hardening from 20260701170000_harden_message_templates.sql.
--
-- Three shape changes + one access-model rewrite:
--   1. `context` — operational context for the picker (`lead` or
--      `cobranca`), stored as a Postgres enum (matching the pattern
--      already used by `status` and `channel`). Backfilled on the seed
--      rows before becoming NOT NULL.
--   2. Reconciliation: the original seed used `{{destino}}` as the
--      destination variable. Task 1 standardized on `{{viagem}}` (see
--      src/domains/messaging/services/template-context.ts). Both the
--      visible body and the `variables` JSONB in the seed rows are
--      rewritten so the gallery and the rendering engine agree.
--   3. `is_system` / `agency_id` consistency: a system template must
--      have `agency_id = NULL`; an agency template must have `agency_id`
--      populated. Enforced by a single CHECK constraint.
--   4. RLS — replace the system-only SELECT policy with one that, in
--      addition to published built-ins, lets agency members read
--      every row of their own agency regardless of status (drafts
--      and inactive rows must be visible in management), and adds the
--      missing INSERT / UPDATE / DELETE policies for agency members.
--      Uses the SECURITY DEFINER helper `public.get_my_agency_ids()`
--      (introduced in 20260606115730_fix_agency_members_rls_recursion.sql)
--      to avoid the agency_members recursion issue.
--   5. Partial index for the agency-scoped read path on
--      (agency_id, context, status, sort_order) WHERE is_system = false.
--      The existing partial index on system templates is preserved.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Add `context` column as a Postgres enum (matches the pattern already
--    used by `status` and `channel` on this table).
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.message_template_context as enum ('lead', 'cobranca');
exception when duplicate_object then null;
end $$;

alter table public.message_templates
  add column if not exists context public.message_template_context;

-- ----------------------------------------------------------------------------
-- 2. Backfill / reconcile the two system seeds
-- ----------------------------------------------------------------------------
-- The original seeds used `{{destino}}` as the destination variable. Task 1
-- renamed it to `{{viagem}}` everywhere in the rendering layer; this UPDATE
-- brings the persisted rows in line so the gallery rendering and the template
-- picker agree on the variable name.

-- "Confirmação de inscrição" -> lead context, swap destino -> viagem.
update public.message_templates
   set body = replace(body, '{{destino}}', '{{viagem}}'),
       variables = '[{"name":"nome","type":"string"},{"name":"viagem","type":"string"}]'::jsonb,
       context = 'lead'
 where is_system = true
   and name = 'Confirmação de inscrição'
   and (body like '%{{destino}}%' or context is distinct from 'lead');

-- "Lembrete de pagamento" -> cobranca context, swap destino -> viagem.
update public.message_templates
   set body = replace(body, '{{destino}}', '{{viagem}}'),
       variables = '[{"name":"nome","type":"string"},{"name":"valor","type":"string"},{"name":"viagem","type":"string"},{"name":"vencimento","type":"string"}]'::jsonb,
       context = 'cobranca'
 where is_system = true
   and name = 'Lembrete de pagamento'
   and (body like '%{{destino}}%' or context is distinct from 'cobranca');

-- ----------------------------------------------------------------------------
-- 3. Tighten context to NOT NULL and add the is_system / agency_id CHECK
-- ----------------------------------------------------------------------------
alter table public.message_templates
  alter column context set not null;

-- A row is either a system built-in (no owner) or an agency template (must
-- have an owner). Adding the consistency check BEFORE allowing client
-- writes prevents the obvious bad combinations from sneaking in via a
-- service-role INSERT.
alter table public.message_templates
  add constraint message_templates_owner_consistency_chk
    check (
      (is_system = true  and agency_id is null)
      or
      (is_system = false and agency_id is not null)
    );

-- ----------------------------------------------------------------------------
-- 4. RLS — replace the system-only SELECT policy and add agency CRUD
-- ----------------------------------------------------------------------------
-- Reads:
--   - System built-ins: visible when published (gallery / picker);
--   - Agency rows: visible to agency members regardless of status, so the
--     management surface can show drafts (inactive) and edits-in-progress.
--
-- Writes (INSERT / UPDATE / DELETE):
--   - Agency members can CRUD only their own agency's rows. `is_system`
--     must always be false (built-ins are immutable from the client) and
--     `agency_id` must match a membership of the caller. The same USING
--     and WITH CHECK shape means a row can never be "moved" to another
--     agency by editing `agency_id`.

-- Restore table-level INSERT / UPDATE / DELETE for authenticated. The
-- initial migration revoked these for MVP (built-ins only); agency CRUD
-- is the reason they come back. The actual write policy is below.
grant insert, update, delete on public.message_templates to authenticated;

drop policy if exists "Authenticated can read published built-in templates"
  on public.message_templates;

create policy "Agency members can read built-in or own-agency templates"
  on public.message_templates for select
  to authenticated
  using (
    (is_system = true and status = 'published')
    or
    (is_system = false
     and agency_id in (select agency_id from public.get_my_agency_ids()))
  );

drop policy if exists "Agency members can insert own-agency templates"
  on public.message_templates;

create policy "Agency members can insert own-agency templates"
  on public.message_templates for insert
  to authenticated
  with check (
    is_system = false
    and agency_id in (select agency_id from public.get_my_agency_ids())
  );

drop policy if exists "Agency members can update own-agency templates"
  on public.message_templates;

create policy "Agency members can update own-agency templates"
  on public.message_templates for update
  to authenticated
  using (
    is_system = false
    and agency_id in (select agency_id from public.get_my_agency_ids())
  )
  with check (
    is_system = false
    and agency_id in (select agency_id from public.get_my_agency_ids())
  );

drop policy if exists "Agency members can delete own-agency templates"
  on public.message_templates;

create policy "Agency members can delete own-agency templates"
  on public.message_templates for delete
  to authenticated
  using (
    is_system = false
    and agency_id in (select agency_id from public.get_my_agency_ids())
  );

-- ----------------------------------------------------------------------------
-- 5. Partial index for the agency-scoped read path
-- ----------------------------------------------------------------------------
-- The new read path is `(agency_id, context, status, sort_order)` filtered
-- to agency rows (`is_system = false`). Keeping the index partial isolates
-- it from the system path, which is already covered by the existing
-- `idx_message_templates_system_published` partial index from
-- 20260701170000_harden_message_templates.sql.
create index if not exists idx_message_templates_agency_context
  on public.message_templates(agency_id, context, status, sort_order)
  where is_system = false;
