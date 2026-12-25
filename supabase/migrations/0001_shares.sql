-- Optional. GITOPOLIS runs without a database.
create table if not exists public.city_shares (
  id uuid primary key default gen_random_uuid(),
  login text not null check (login ~* '^[a-z0-9](-?[a-z0-9]){0,38}$'),
  config jsonb not null check (pg_column_size(config) < 4096),
  generator_version int not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '180 days'
);
create index if not exists city_shares_login_idx on public.city_shares (lower(login), created_at desc);
create index if not exists city_shares_expiry_idx on public.city_shares (expires_at);

-- Only the server's service role can read or write. There are no public policies on purpose.
alter table public.city_shares enable row level security;

-- Retention: schedule this daily, for example with pg_cron.
-- delete from public.city_shares where expires_at < now();
