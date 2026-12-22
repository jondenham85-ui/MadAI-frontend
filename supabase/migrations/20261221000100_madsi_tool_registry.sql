-- MADSI Tool Registry: proposals are stored for review; this table does not provide dynamic code execution.
create table if not exists public.madsi_tools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z][a-z0-9-]{1,47}$'),
  name text not null check (char_length(name) between 1 and 100),
  description text not null check (char_length(description) between 1 and 1200),
  version integer not null default 1 check (version between 1 and 1000),
  status text not null default 'draft' check (status in ('draft','approved','disabled')),
  input_schema jsonb not null default '{}'::jsonb,
  output_schema jsonb not null default '{}'::jsonb,
  artifact text not null check (char_length(artifact) between 1 and 30000),
  artifact_sha256 text check (artifact_sha256 is null or artifact_sha256 ~ '^[a-f0-9]{64}
  test_report jsonb not null default '{"status":"not_run"}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists madsi_tools_status_updated_idx on public.madsi_tools(status, updated_at desc);
alter table public.madsi_tools enable row level security;
-- All access is mediated by the owner-checked MADSI Edge Function using the service role.
revoke all on public.madsi_tools from anon, authenticated;
),
  test_report jsonb not null default '{"status":"not_run"}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists madsi_tools_status_updated_idx on public.madsi_tools(status, updated_at desc);
alter table public.madsi_tools enable row level security;
-- All access is mediated by the owner-checked MADSI Edge Function using the service role.
revoke all on public.madsi_tools from anon, authenticated;
