# Mantik Farm Ticker

A WoW Forever EU market dashboard and farming-data project.

## Current status

- Next.js dashboard with responsive dark layout
- EU PvE / EU PvP market selector
- Alliance / Horde / Neutral / combined market selection
- Live Umbral Market integration for current auction-house prices
- Gold conversion from copper, 24-hour price trend, auction quantity and sales/day
- Item names link to their Umbral Market item pages
- Visible "Data by Umbral Market" attribution
- Server-side API route with one-hour data caching

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Data source and usage

The market adapter uses the public Umbral Market WoW Forever API:
https://umbralmarket.com/forever/developers

No API key is required. The source refreshes auction-house data about hourly. The app caches API responses for one hour and requests complete auction-house datasets rather than fetching each item separately.

Wherever prices are shown, keep the visible attribution link:
https://umbralmarket.com/forever

Do not resell or republish the source data as an independent price feed. Do not put private credentials in browser code.

## Next development steps

1. Validate the integration against a deployed preview.
2. Add verified item categories and detailed price history.
3. Build the NPC/drop-rate dataset for WoW Forever.
4. Calculate gold per 100 kills and gold per hour from verified drop chances and market values.
5. Add scheduled persistence if historical snapshots beyond the source API are needed.


## Historical price snapshots

The protected `/api/price-snapshot` endpoint collects current EU PvE/PvP prices for all,
Alliance, Horde and Neutral and writes positive market prices to Supabase
`public.price_snapshots`. Configure `CRON_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`
and `SUPABASE_SECRET_KEY` in Vercel. Apply `supabase/price-snapshots-index.sql`
once in the Supabase SQL Editor, then call the endpoint on a schedule with
`Authorization: Bearer <CRON_SECRET>` (recommended: every 30 minutes).

The endpoint is intentionally protected and does not schedule itself. Configure
a scheduler (for example a cron service) to call the deployed URL
`https://YOUR-DOMAIN/api/price-snapshot`. Historical columns fill only after
the first snapshot has been stored and the corresponding time window has elapsed.
