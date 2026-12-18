import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const API = "https://umbralmarket.com/api/forever/v1";
const USER_AGENT = "Mantik-Farm-Ticker/0.1 (WoW Forever community dashboard)";
const realms = [
  { key: "pve", ruleset: "normal" },
  { key: "pvp", ruleset: "pvp" },
] as const;
const factions = ["alliance", "horde", "neutral"] as const;

type HouseSet = { set: string; label: string; ruleset: string };
type ApiItems = { fields: string[]; rows: unknown[][]; ts?: number };
type Snapshot = {
  realm: string;
  faction: string;
  item_id: number;
  variant_key: string;
  market_price: number;
  captured_at: string;
};

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Umbral Market returned HTTP " + response.status);
  return response.json() as Promise<T>;
}

async function saveBatch(
  supabaseUrl: string,
  supabaseKey: string,
  rows: Snapshot[],
): Promise<void> {
  const query = new URLSearchParams({
    on_conflict: "realm,faction,item_id,variant_key,captured_at",
  });
  const response = await fetch(
    `${supabaseUrl}/rest/v1/price_snapshots?${query.toString()}`,
    {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(rows),
      cache: "no-store",
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    throw new Error("Supabase insert failed (" + response.status + "): " + detail.slice(0, 500));
  }
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_SUPABASE_URL oder SUPABASE_SECRET_KEY fehlt." },
      { status: 500 },
    );
  }

  try {
    const houses = await getJson<{ sets: HouseSet[] }>(API + "/houses?region=eu");
    const capturedAt = new Date();
    capturedAt.setUTCMinutes(0, 0, 0);
    const capturedAtIso = capturedAt.toISOString();
    let totalRows = 0;
    const results: { realm: string; faction: string; items: number }[] = [];

    for (const realm of realms) {
      const house = houses.sets.find((entry) => entry.ruleset === realm.ruleset);
      if (!house) throw new Error("Kein Umbral-Auktionshaus für " + realm.key + " gefunden.");

      for (const faction of factions) {
        const data = await getJson<ApiItems>(
          API + "/items?region=eu&set=" + encodeURIComponent(house.set) +
          "&faction=" + faction + "&loc=de",
        );
        const indexes: Record<string, number> = {};
        data.fields.forEach((field, index) => { indexes[field] = index; });
        if (indexes.id === undefined || indexes.mkt === undefined) {
          throw new Error("Umbral-Antwort enthält nicht die benötigten Felder id und mkt.");
        }

        const rows: Snapshot[] = [];
        for (const row of data.rows) {
          const itemId = Number(row[indexes.id]);
          const marketPrice = Number(row[indexes.mkt] || 0);
          if (!Number.isInteger(itemId) || itemId <= 0 || !Number.isFinite(marketPrice) || marketPrice <= 0) continue;

          // Match /api/market: base items and suffix/bonus variants must have
          // separate history series, even when they share the same item ID.
          const bkey = indexes.bkey === undefined ? "" : String(row[indexes.bkey] || "");
          const suffix = indexes.sfx === undefined ? "" : String(row[indexes.sfx] || "");
          const variantKey = bkey || suffix ? bkey + "|" + suffix : "";

          rows.push({
            realm: realm.key,
            faction,
            item_id: itemId,
            variant_key: variantKey,
            market_price: marketPrice,
            captured_at: capturedAtIso,
          });
        }

        for (let offset = 0; offset < rows.length; offset += 1000) {
          await saveBatch(supabaseUrl, supabaseKey, rows.slice(offset, offset + 1000));
        }
        totalRows += rows.length;
        results.push({ realm: realm.key, faction, items: rows.length });
      }
    }

    return NextResponse.json({
      ok: true,
      captured_at: capturedAtIso,
      rows_saved: totalRows,
      markets: results,
      source: "Umbral Market",
      variant_aware: true,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json(
      { error: "Preissnapshots konnten nicht gespeichert werden.", detail },
      { status: 502 },
    );
  }
}
