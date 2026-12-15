-- Run once in the Supabase SQL Editor.
-- Supports idempotent snapshot writes from /api/price-snapshot.
create unique index if not exists price_snapshots_realm_faction_item_captured_at_uidx
on public.price_snapshots (realm, faction, item_id, captured_at);

create index if not exists price_snapshots_lookup_idx
on public.price_snapshots (realm, faction, item_id, captured_at desc);
