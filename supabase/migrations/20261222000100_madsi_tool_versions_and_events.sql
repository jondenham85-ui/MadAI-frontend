-- Immutable tool versions and append-only audit events.
-- These tables are deliberately not wired to execution or customer-facing routes yet.

create table if not exists public.madsi_tool_versions (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references public.madsi_tools(id) on delete restrict,
  version integer not null check (version between 1 and 1000),
  artifact text not null check (char_length(artifact) between 1 and 30000),
  artifact_sha256 text not null check (artifact_sha256 ~ '^[a-f0-9]{64}$'),
  input_schema jsonb not null,
  output_schema jsonb not null,
  review_report jsonb not null default '{"status":"not_run"}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (tool_id, version),
  unique (tool_id, artifact_sha256)
);

create index if not exists madsi_tool_versions_tool_created_idx
  on public.madsi_tool_versions(tool_id, created_at desc);

create table if not exists public.madsi_tool_events (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references public.madsi_tools(id) on delete restrict,
  version_id uuid references public.madsi_tool_versions(id) on delete restrict,
  actor_id uuid references auth.users(id) on delete restrict,
  event_type text not null check (
    event_type in (
      'proposal_created',
      'static_review_completed',
      'review_approved',
      'disabled',
      'staging_requested',
      'staging_completed',
      'release_approved',
      'execution_blocked',
      'rollback'
    )
  ),
  metadata jsonb not null default '{}'::jsonb
    check (pg_column_size(metadata) <= 8192),
  created_at timestamptz not null default now()
);

create index if not exists madsi_tool_events_tool_created_idx
  on public.madsi_tool_events(tool_id, created_at desc);

alter table public.madsi_tool_versions enable row level security;
alter table public.madsi_tool_events enable row level security;

revoke all on public.madsi_tool_versions from anon, authenticated;
revoke all on public.madsi_tool_events from anon, authenticated;
grant select, insert on public.madsi_tool_versions to service_role;
grant select, insert on public.madsi_tool_events to service_role;

create or replace function public.reject_madsi_tool_record_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'MADSI tool versions and audit events are append-only';
end;
$$;

drop trigger if exists madsi_tool_versions_immutable on public.madsi_tool_versions;
create trigger madsi_tool_versions_immutable
before update or delete on public.madsi_tool_versions
for each row execute function public.reject_madsi_tool_record_mutation();

drop trigger if exists madsi_tool_events_immutable on public.madsi_tool_events;
create trigger madsi_tool_events_immutable
before update or delete on public.madsi_tool_events
for each row execute function public.reject_madsi_tool_record_mutation();

revoke all on function public.reject_madsi_tool_record_mutation() from public, anon, authenticated;
