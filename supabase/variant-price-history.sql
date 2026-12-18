-- Variant-aware historical prices.
-- Run this once in the Supabase SQL Editor BEFORE deploying the matching app code.
-- Existing base-item rows are preserved with variant_key = ''.

alter table public.price_snapshots
  add column if not exists variant_key text not null default '';

drop index if exists public.price_snapshots_unique_hour_idx;
drop index if exists public.price_snapshots_realm_faction_item_captured_at_uidx;

create unique index if not exists price_snapshots_variant_unique_idx
  on public.price_snapshots (realm, faction, item_id, variant_key, captured_at);

drop index if exists public.price_snapshots_lookup_idx;
create index if not exists price_snapshots_variant_lookup_idx
  on public.price_snapshots (realm, faction, item_id, variant_key, captured_at desc);

comment on column public.price_snapshots.variant_key is
  'Umbral Market item variant identity: bkey|suffix; empty string for base item.';
