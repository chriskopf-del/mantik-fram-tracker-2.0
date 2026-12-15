import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const factions = ["all", "alliance", "horde", "neutral"];
const realms = ["pve", "pvp"];

type Snapshot = { item_id: number; market_price: number; captured_at: string };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const realm = params.get("realm") || "";
  const faction = params.get("faction") || "";
  const ids = (params.get("ids") || "")
    .split(",")
    .map(value => Number(value))
    .filter(value => Number.isInteger(value) && value > 0);

  if (!realms.includes(realm) || !factions.includes(faction) || !ids.length || ids.length > 1000) {
    return NextResponse.json({ error: "Ungültige Parameter. Erlaubt sind bis zu 1.000 Item-IDs." }, { status: 400 });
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

  const baseFilters = new URLSearchParams({
    select: "item_id,market_price,captured_at",
    realm: `eq.${realm}`,
    faction: `eq.${faction}`,
    item_id: `in.(${ids.join(",")})`,
    order: "captured_at.asc,item_id.asc",
  });

  try {
    const snapshots: Snapshot[] = [];
    // Use explicit PostgREST limit/offset pagination. A stable two-column
    // order prevents rows sharing the hourly timestamp from being skipped.
    for (let offset = 0; ; offset += 1000) {
      const filters = new URLSearchParams(baseFilters);
      filters.set("limit", "1000");
      filters.set("offset", String(offset));
      const response = await fetch(`${supabaseUrl}/rest/v1/price_snapshots?${filters.toString()}`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Accept: "application/json",
        },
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

    // Keep the selected faction's own market history. In particular, "all"
    // is a separately stored stream and must not be reconstructed from factions.
    const sampled = snapshots
      .filter(snapshot => Number.isFinite(new Date(snapshot.captured_at).getTime()) && Number(snapshot.market_price) > 0)
      .sort((a, b) => a.item_id - b.item_id || a.captured_at.localeCompare(b.captured_at));

    return NextResponse.json({
      realm,
      faction,
      requested_items: ids.length,
      returned_snapshots: sampled.length,
      snapshots: sampled,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ error: "Preishistorie konnte nicht geladen werden.", detail }, { status: 502 });
  }
}
