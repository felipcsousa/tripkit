-- ============================================================================
-- Messaging — harden message_templates with CHECK constraints + partial indexes
-- ----------------------------------------------------------------------------
-- Round-2 CI review: shape and length were unconstrained, allowing silent
-- corruption via service-role writes. The published body cap matches the
-- render engine's 4096-char default; the variables column must be a JSON
-- array (matching the domain schema). Indexes are partial (WHERE is_system)
-- to match the only supported read path.
-- ============================================================================

-- 1. CHECK constraints ------------------------------------------------------
alter table public.message_templates
  add constraint message_templates_body_length_chk
    check (length(body) between 1 and 4096),
  add constraint message_templates_name_length_chk
    check (length(name) between 1 and 120),
  add constraint message_templates_description_length_chk
    check (description is null or length(description) <= 280),
  add constraint message_templates_category_length_chk
    check (length(category) between 1 and 60),
  add constraint message_templates_variables_is_array_chk
    check (jsonb_typeof(variables) = 'array');

-- 2. Partial indexes on the supported read path ----------------------------
-- (replace the full btree indexes that the original migration created.)
drop index if exists public.idx_message_templates_status;
drop index if exists public.idx_message_templates_category;

create index if not exists idx_message_templates_system_published
  on public.message_templates(category, sort_order, name)
  where is_system and status = 'published';
