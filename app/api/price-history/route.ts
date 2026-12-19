import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const factions = ["all", "alliance", "horde", "neutral"];
const realms = ["pve", "pvp"];

type Snapshot = { item_id: number; variant_key: string; faction: string; market_price: number; captured_at: string };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const realm = params.get("realm") || "";
  const faction = params.get("faction") || "";
  // Include legacy aggregate snapshots as a fallback. Older cron runs stored
  // faction="all", while newer runs store each faction separately.
  const queryFactions = faction === "all"
    ? ["alliance", "horde", "neutral", "all"]
    : [faction, "all"];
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
    select: "item_id,variant_key,faction,market_price,captured_at",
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
    // Keep at most one observation per item/variant and four-hour window.
    // For a selected faction, its own snapshot wins; legacy "all" data is
    // used only when no snapshot for that faction exists in the same window.
    // In the combined view, faction snapshots win over legacy aggregate data.
    const buckets = new Map<string, { snapshot: Snapshot; priority: number }>();
    for (const snapshot of valid) {
      const bucket = Math.floor(new Date(snapshot.captured_at).getTime() / (4 * 60 * 60 * 1000));
      const key = String(snapshot.item_id) + "|" + (snapshot.variant_key || "") + "|" + bucket;
      const isLegacyAll = snapshot.faction === "all";
      const priority = isLegacyAll ? 1 : 2;
      const previous = buckets.get(key);
      if (
        !previous ||
        priority > previous.priority ||
        (priority === previous.priority && new Date(snapshot.captured_at).getTime() > new Date(previous.snapshot.captured_at).getTime())
      ) {
        buckets.set(key, { snapshot, priority });
      }
    }
    const sampled = Array.from(buckets.values()).map(entry => entry.snapshot)
      .sort((x, y) => x.item_id - y.item_id || (x.variant_key || "").localeCompare(y.variant_key || "") || x.captured_at.localeCompare(y.captured_at));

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
