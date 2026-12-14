import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const factions = ["all", "alliance", "horde", "neutral"];
const realms = ["pve", "pvp"];

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const realm = params.get("realm") || "";
  const faction = params.get("faction") || "";
  const ids = (params.get("ids") || "").split(",").map(value => Number(value)).filter(value => Number.isInteger(value) && value > 0);

  if (!realms.includes(realm) || !factions.includes(faction) || !ids.length || ids.length > 250) {
    return NextResponse.json({ error: "Ungültige Parameter. Erlaubt sind bis zu 250 Item-IDs." }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Supabase-Umgebungsvariablen fehlen." }, { status: 500 });
  }

  const query = new URLSearchParams({
    select: "item_id,market_price,captured_at",
    realm: `eq.${realm}`,
    faction: `eq.${faction}`,
    captured_at: `gte.${new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString()}`,
    item_id: `in.(${ids.join(",")})`,
    order: "captured_at.asc",
    limit: "10000"
  });

  try {
    const snapshots: { item_id: number; market_price: number; captured_at: string }[] = [];
    for (let offset = 0; ; offset += 1000) {
      const response = await fetch(`${supabaseUrl}/rest/v1/price_snapshots?${query.toString()}`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Accept: "application/json",
          "Range-Unit": "items",
          Range: `${offset}-${offset + 999}`
        },
        cache: "no-store"
      });
      if (!response.ok) {
        const detail = await response.text();
        return NextResponse.json({ error: "Preishistorie konnte nicht geladen werden.", detail: detail.slice(0, 500) }, { status: 502 });
      }
      const page = await response.json() as typeof snapshots;
      snapshots.push(...page);
      if (page.length < 1000) break;
    }
    return NextResponse.json({ snapshots });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ error: "Preishistorie konnte nicht geladen werden.", detail }, { status: 502 });
  }
}
