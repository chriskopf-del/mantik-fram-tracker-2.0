import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const factions = ["all", "alliance", "horde", "neutral"];
const realms = ["pve", "pvp"];

type Snapshot = { item_id: number; variant_key: string; market_price: number; captured_at: string };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const realm = params.get("realm") || "";
  const faction = params.get("faction") || "";
  const queryFactions = faction === "all" ? ["alliance", "horde", "neutral"] : [faction];
  const ids = (params.get("ids") || "")
    .split(",")
    .map(value => Number(value))
    .filter(value => Number.isInteger(value) && value > 0);

  if (!realms.includes(realm) || !factions.includes(faction) || !ids.length || ids.length > 300) {
    return NextResponse.json({ error: "Ungültige Parameter. Erlaubt sind bis zu 300 Item-IDs." }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  const deploymentInfo = {
    deployment_environment: process.env.VERCEL_ENV || "unknown",
    deployment_branch: process.env.VERCEL_GIT_COMMIT_REF || "unknown",
  };
  if (!supabaseUrl) {
    return NextResponse.json({
      error: "Supabase-Konfiguration unvollständig.",
      missing_variables: ["NEXT_PUBLIC_SUPABASE_URL"],
      ...deploymentInfo,
    }, { status: 500 });
  }
  if (!supabaseKey) {
    return NextResponse.json({
      error: "Supabase-Konfiguration unvollständig.",
      missing_variables: ["SUPABASE_SECRET_KEY"],
      ...deploymentInfo,
    }, { status: 500 });
  }

  const baseFilters = (queryFaction: string) => new URLSearchParams({
    select: "item_id,variant_key,market_price,captured_at",
    realm: "eq." + realm,
    faction: "eq." + queryFaction,
    item_id: "in.(" + ids.join(",") + ")",
    captured_at: "gte." + new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
    order: "captured_at.asc,item_id.asc",
  });

  try {
    const snapshots: Snapshot[] = [];
    for (const queryFaction of queryFactions) {
      const filtersBase = baseFilters(queryFaction);
      for (let offset = 0; ; offset += 1000) {
        const filters = new URLSearchParams(filtersBase);
        filters.set("limit", "1000");
        filters.set("offset", String(offset));
        const response = await fetch(supabaseUrl + "/rest/v1/price_snapshots?" + filters.toString(), {
          headers: { apikey: supabaseKey, Authorization: "Bearer " + supabaseKey, Accept: "application/json" },
          cache: "no-store",
        });
        if (!response.ok) {
          const detail = await response.text();
          return NextResponse.json({ error: "Preishistorie konnte nicht geladen werden.", detail: detail.slice(0, 500) }, { status: 502 });
        }
        const page = await response.json() as Snapshot[];
        snapshots.push(...page);
        if (page.length < 1000) break;
      }
    }

    const valid = snapshots.filter(snapshot => Number.isFinite(new Date(snapshot.captured_at).getTime()) && Number(snapshot.market_price) > 0);
    // Reconstruct "all" from the three faction snapshots at each exact capture time.
    const combined = new Map<string, Snapshot>();
    for (const snapshot of valid) {
      const key = String(snapshot.item_id) + "|" + (snapshot.variant_key || "") + "|" + snapshot.captured_at;
      const previous = combined.get(key);
      if (!previous || Number(snapshot.market_price) < Number(previous.market_price)) combined.set(key, snapshot);
    }
    // Keep at most one observation per item and four-hour window. The UI
    // needs 24h/3d/7d/30d reference points, not every hourly duplicate.
    const buckets = new Map<string, Snapshot>();
    for (const snapshot of Array.from(combined.values())) {
      const bucket = Math.floor(new Date(snapshot.captured_at).getTime() / (4 * 60 * 60 * 1000));
      buckets.set(String(snapshot.item_id) + "|" + (snapshot.variant_key || "") + "|" + bucket, snapshot);
    }
    const sampled = Array.from(buckets.values()).sort((x, y) => x.item_id - y.item_id || (x.variant_key || "").localeCompare(y.variant_key || "") || x.captured_at.localeCompare(y.captured_at));

    return NextResponse.json({
      realm,
      faction,
      requested_items: ids.length,
      returned_snapshots: sampled.length,
      snapshots: sampled,
    }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ error: "Preishistorie konnte nicht geladen werden.", detail }, { status: 502 });
  }
}
