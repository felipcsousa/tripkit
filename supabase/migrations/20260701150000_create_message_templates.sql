-- ============================================================================
-- Messaging MVP — message_templates (built-in) + seed
-- ----------------------------------------------------------------------------
-- System-wide built-in message templates (is_system = true, agency_id null).
-- Any authenticated agency member can SELECT published built-ins; writes are
-- service-role only (no client INSERT/UPDATE/DELETE in MVP). Custom/user-owned
-- templates (subsystem B) are deferred — the agency_id column is reserved.
--
-- Design: docs frozen plan "message-templates (WhatsApp)" — H2.
-- Conventions inherited from 20260618100000_create_payment_tables.sql.
-- ============================================================================

-- 1. Enums --------------------------------------------------------------------
do $$ begin
  create type public.message_template_status as enum ('draft', 'published');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.message_template_channel as enum ('whatsapp', 'sms', 'push', 'email');
exception when duplicate_object then null;
end $$;

-- 2. Table -------------------------------------------------------------------
create table if not exists public.message_templates (
  id          uuid primary key default gen_random_uuid(),
  agency_id   uuid references public.agencies(id) on delete cascade, -- null = system built-in
  name        text not null,
  description text,
  category    text not null default 'geral',
  channel     public.message_template_channel not null default 'whatsapp',
  body        text not null,
  variables   jsonb not null default '[]'::jsonb,
  status      public.message_template_status not null default 'draft',
  is_system   boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 3. Indexes + idempotent seed anchor ----------------------------------------
create index if not exists idx_message_templates_status
  on public.message_templates(status);
create index if not exists idx_message_templates_category
  on public.message_templates(category);

-- Partial unique on (name) for system rows so the seed is idempotent.
create unique index if not exists uq_message_templates_system_name
  on public.message_templates(name) where is_system;

-- 4. Row Level Security ------------------------------------------------------
alter table public.message_templates enable row level security;

drop policy if exists "Authenticated can read published built-in templates"
  on public.message_templates;
create policy "Authenticated can read published built-in templates"
  on public.message_templates for select to authenticated
  using (is_system = true and status = 'published');

-- No INSERT/UPDATE/DELETE policies: clients cannot mutate templates in MVP.
-- Seeding and admin edits go through the service role (bypasses RLS).
revoke insert, update, delete on public.message_templates from authenticated, anon;

-- 5. Seed — pt-BR built-ins (confirmação de inscrição + lembrete de pagamento)
insert into public.message_templates
  (name, description, category, channel, body, variables, status, is_system, sort_order)
values
  (
    'Confirmação de inscrição',
    'Agradecer a inscrição e confirmar o interesse na viagem.',
    'inscricao',
    'whatsapp',
    'Olá {{nome}}! Recebemos sua inscrição para {{destino}}. Que ótimo ter você conosco nessa viagem! Em breve entraremos em contato com os próximos passos.',
    '[{"name":"nome","type":"string"},{"name":"destino","type":"string"}]'::jsonb,
    'published', true, 10
  ),
  (
    'Lembrete de pagamento',
    'Cobrança amigável de uma parcela ou entrada.',
    'pagamento',
    'whatsapp',
    'Olá {{nome}}! Lembrando que o valor de {{valor}} referente à sua viagem para {{destino}} vence em {{vencimento}}. Qualquer dúvida, estamos à disposição.',
    '[{"name":"nome","type":"string"},{"name":"valor","type":"string"},{"name":"destino","type":"string"},{"name":"vencimento","type":"string"}]'::jsonb,
    'published', true, 20
  )
on conflict (name) where is_system do nothing;
