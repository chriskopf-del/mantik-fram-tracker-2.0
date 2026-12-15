-- Mantik's Live Tracker: hourly market price history
-- Run once in the Supabase SQL Editor.

create table if not exists public.price_snapshots (
  realm text not null check (realm in ('pve', 'pvp')),
  faction text not null check (faction in ('alliance', 'horde', 'neutral')),
  item_id bigint not null,
  market_price numeric(20, 0) not null check (market_price > 0),
  captured_at timestamptz not null,
  created_at timestamptz not null default now()
);

create unique index if not exists price_snapshots_unique_hour_idx
  on public.price_snapshots (realm, faction, item_id, captured_at);

create index if not exists price_snapshots_lookup_idx
  on public.price_snapshots (realm, faction, item_id, captured_at desc);

alter table public.price_snapshots enable row level security;

-- Access is server-side only through the Supabase service/secret key.
-- Do not expose SUPABASE_SECRET_KEY in browser code.
