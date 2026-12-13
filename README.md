# Mantik Farm Ticker

A WoW Forever EU market and farming dashboard prototype.

## Current status

- Next.js dashboard scaffold
- EU PvE / EU PvP market selector
- Alliance / Horde / Neutral UI selector
- Item search and category filters
- Responsive dark dashboard layout
- Clearly marked demo placeholders (no live market data connected yet)

## Run locally

```bash
npm install
npm run dev
```

## Next steps

1. Confirm the Umbral Market API endpoints and supported EU PvE/PvP market identifiers.
2. Implement a server-side data adapter and cache.
3. Persist hourly snapshots for price and stock history.
4. Add verified item/NPC drop data and farm-yield calculations.
5. Configure scheduled synchronization and deployment.

Do not put Blizzard client secrets in browser code. Use server-side environment variables only if a verified Blizzard endpoint is required.
