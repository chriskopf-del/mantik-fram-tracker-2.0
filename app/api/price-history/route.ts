import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

  if (!realms.includes(realm) || !factions.includes(faction) || !ids.length || ids.length > 250) {
    return NextResponse.json({ error: "Ungültige Parameter. Erlaubt sind bis zu 250 Item-IDs." }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Supabase-Umgebungsvariablen fehlen." }, { status: 500 });
  }

  const filters = new URLSearchParams({
    select: "item_id,market_price,captured_at",
    realm: `eq.${realm}`,
    captured_at: `gte.${new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()}`,
    item_id: `in.(${ids.join(",")})`,
    order: "captured_at.asc",
  });
  // The combined "all" market is built from the three individual auction houses.
  filters.set("faction", faction === "all" ? "in.(alliance,horde,neutral)" : `eq.${faction}`);

  try {
    const snapshots: Snapshot[] = [];
    for (let offset = 0; ; offset += 1000) {
      const response = await fetch(`${supabaseUrl}/rest/v1/price_snapshots?${filters.toString()}`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Accept: "application/json",
          "Range-Unit": "items",
          Range: `${offset}-${offset + 999}`,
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

    // Combine faction prices at each item/time using the median, matching the
    // combined market's aim of avoiding a single faction's outlier.
    const groups = new Map<string, Snapshot[]>();
    for (const snapshot of snapshots) {
      const timestamp = new Date(snapshot.captured_at).getTime();
      if (!Number.isFinite(timestamp) || !(snapshot.market_price > 0)) continue;
      const key = `${snapshot.item_id}:${snapshot.captured_at.slice(0, 16)}`;
      const group = groups.get(key) || [];
      group.push(snapshot);
      groups.set(key, group);
    }

    const combined: Snapshot[] = [];
    Array.from(groups.values()).forEach(group => {
      const prices = group
        .map(row => Number(row.market_price))
        .filter(price => Number.isFinite(price) && price > 0)
        .sort((a, b) => a - b);
      if (!prices.length) continue;
      const middle = Math.floor(prices.length / 2);
      const market_price = prices.length % 2
        ? prices[middle]
        : (prices[middle - 1] + prices[middle]) / 2;
      combined.push({ ...group[0], market_price });
    });

    return NextResponse.json({
      snapshots: combined.sort((a, b) =>
        a.item_id - b.item_id || a.captured_at.localeCompare(b.captured_at)
      ),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ error: "Preishistorie konnte nicht geladen werden.", detail }, { status: 502 });
  }
}
