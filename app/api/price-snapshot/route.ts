import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const API = "https://umbralmarket.com/api/forever/v1";
const USER_AGENT = "Mantik-Farm-Ticker/0.1 (WoW Forever community dashboard)";
const realms = ["pve", "pvp"] as const;
const factions = ["all", "alliance", "horde", "neutral"] as const;
const BATCH_SIZE = 500;

type HouseSet = { set: string; label: string; ruleset: string };
type ApiItems = { fields: string[]; rows: unknown[][]; ts?: number };
type SnapshotRow = { realm: string; faction: string; item_id: number; variant_key: string; market_price: number; captured_at: string };

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    cache: "no-store"
  });
  if (!response.ok) throw new Error("Umbral Market returned HTTP " + response.status);
  return response.json() as Promise<T>;
}

async function collectHouse(realm: typeof realms[number], faction: typeof factions[number], capturedAt: string) {
  const houses = await getJson<{ sets: HouseSet[] }>(API + "/houses?region=eu");
  const ruleset = realm === "pve" ? "normal" : "pvp";
  const house = houses.sets.find(entry => entry.ruleset === ruleset);
  if (!house) throw new Error("Kein Umbral-Auktionshaus für " + realm);

  const data = await getJson<ApiItems>(
    API + "/items?region=eu&set=" + encodeURIComponent(house.set) + "&faction=" + faction + "&loc=de"
  );
  const indexes: Record<string, number> = {};
  data.fields.forEach((field, index) => { indexes[field] = index; });
  if (indexes.id === undefined || indexes.mkt === undefined) {
    throw new Error("Umbral-Antwort enthält keine id-/mkt-Felder (" + realm + "/" + faction + ")");
  }

  const rows: SnapshotRow[] = [];
  for (const row of data.rows) {
    // Keep base items and suffix/bonus variants in separate history series.
    const bkey = indexes.bkey === undefined ? "" : String(row[indexes.bkey] || "");
    const suffix = indexes.sfx === undefined ? "" : String(row[indexes.sfx] || "");
    const variantKey = bkey || suffix ? bkey + "|" + suffix : "";
    const itemId = Number(row[indexes.id]);
    const marketPrice = Number(row[indexes.mkt] || 0);
    if (!Number.isInteger(itemId) || itemId <= 0 || !Number.isFinite(marketPrice) || marketPrice <= 0) continue;
    rows.push({ realm, faction, item_id: itemId, variant_key: variantKey, market_price: marketPrice, captured_at: capturedAt });
  }
  return { rows, sourceTimestamp: Number(data.ts || 0), house: house.label };
}

async function runSnapshot(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET ist in Vercel nicht gesetzt." }, { status: 500 });
  if (request.headers.get("authorization") !== "Bearer " + secret) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Supabase-Umgebungsvariablen fehlen." }, { status: 500 });
  }

  const capturedAt = new Date().toISOString();
  const results: { realm: string; faction: string; count: number; house: string }[] = [];
  try {
    for (const realm of realms) {
      for (const faction of factions) {
        const collected = await collectHouse(realm, faction, capturedAt);
        for (let start = 0; start < collected.rows.length; start += BATCH_SIZE) {
          const batch = collected.rows.slice(start, start + BATCH_SIZE);
          const query = new URLSearchParams({ on_conflict: "realm,faction,item_id,variant_key,captured_at" });
          const response = await fetch(supabaseUrl + "/rest/v1/price_snapshots?" + query.toString(), {
            method: "POST",
            headers: {
              apikey: supabaseKey,
              Authorization: "Bearer " + supabaseKey,
              "Content-Type": "application/json",
              Prefer: "resolution=merge-duplicates,return=minimal"
            },
            body: JSON.stringify(batch),
            cache: "no-store"
          });
          if (!response.ok) {
            const detail = await response.text();
            throw new Error("Supabase-Speicherung fehlgeschlagen (" + realm + "/" + faction + "): " + detail.slice(0, 400));
          }
        }
        results.push({ realm, faction, count: collected.rows.length, house: collected.house });
      }
    }
    return NextResponse.json({
      ok: true,
      capturedAt,
      totalSnapshots: results.reduce((sum, result) => sum + result.count, 0),
      results
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ ok: false, capturedAt, error: detail, completed: results }, { status: 502 });
  }
}

export async function GET(request: Request) { return runSnapshot(request); }
export async function POST(request: Request) { return runSnapshot(request); }
