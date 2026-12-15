import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

type MarketItem = {
  id: number;
  variantKey?: string;
  name: string;
  marketPrice: number;
  minPrice: number;
  quantity: number;
};

type MarketResponse = {
  items?: MarketItem[];
  error?: string;
};

const factions = ["all", "alliance", "horde", "neutral"] as const;
const realms = ["pve", "pvp"] as const;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET ist nicht konfiguriert." }, { status: 500 });
  }
  if (authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Supabase-Umgebungsvariablen fehlen." }, { status: 500 });
  }

  try {
    const combinations = realms.flatMap(realm => factions.map(faction => ({ realm, faction })));
    const marketResults = await Promise.all(combinations.map(async ({ realm, faction }) => {
      const url = new URL("/api/market", request.url);
      url.searchParams.set("realm", realm);
      url.searchParams.set("faction", faction);
      url.searchParams.set("refresh", "1");
      const response = await fetch(url, { cache: "no-store" });
      const result = await response.json() as MarketResponse;
      if (!response.ok) throw new Error(result.error || `Marktdaten für ${realm}/${faction} konnten nicht geladen werden.`);
      return { realm, faction, items: result.items || [] };
    }));

    let inserted = 0;
    for (const result of marketResults) {
      const capturedAt = new Date().toISOString();
      const rows = result.items
        .filter(item => Number.isFinite(item.id) && item.marketPrice > 0)
        .map(item => ({
          item_id: item.id,
          variant_key: item.variantKey || "",
          item_name: item.name,
          realm: result.realm,
          faction: result.faction,
          market_price: Math.round(item.marketPrice),
          min_price: Math.max(0, Math.round(item.minPrice || 0)),
          quantity: Math.max(0, Math.round(item.quantity || 0)),
          captured_at: capturedAt
        }));

      for (let start = 0; start < rows.length; start += 500) {
        const response = await fetch(`${supabaseUrl}/rest/v1/price_snapshots`, {
          method: "POST",
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal"
          },
          body: JSON.stringify(rows.slice(start, start + 500)),
          cache: "no-store"
        });
        if (!response.ok) {
          const detail = await response.text();
          throw new Error(`Supabase-Speicherung fehlgeschlagen (${response.status}): ${detail.slice(0, 500)}`);
        }
        inserted += Math.min(500, rows.length - start);
      }
    }

    const retentionCutoff = new Date(Date.now() - 92 * 24 * 60 * 60 * 1000).toISOString();
    const cleanupUrl = new URL(`${supabaseUrl}/rest/v1/price_snapshots`);
    cleanupUrl.searchParams.set("captured_at", `lt.${retentionCutoff}`);
    const cleanup = await fetch(cleanupUrl, {
      method: "DELETE",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Prefer: "return=minimal"
      },
      cache: "no-store"
    });
    if (!cleanup.ok) {
      const detail = await cleanup.text();
      throw new Error(`Bereinigung alter Preisdaten fehlgeschlagen (${cleanup.status}): ${detail.slice(0, 500)}`);
    }

    return NextResponse.json({
      success: true,
      combinations: combinations.length,
      inserted,
      retentionDays: 92,
      capturedAt: new Date().toISOString()
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ error: "Preisscan fehlgeschlagen.", detail }, { status: 502 });
  }
}
