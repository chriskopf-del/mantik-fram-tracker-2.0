import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API = "https://umbralmarket.com/api/forever/v1";
const USER_AGENT = "Mantik-Live-Tracker/1.0 (WoW Forever market analysis)";

type HouseSet = {
  set: string;
  label: string;
  ruleset: string;
  houses?: Record<string, number | string>;
};

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error("Umbral Market returned HTTP " + response.status);
  return response.json() as Promise<T>;
}

function numberValue(value: unknown): number {
  const result = Number(value ?? 0);
  return Number.isFinite(result) ? result : 0;
}

export async function GET(request: Request, context: { params: { id: string } }) {
  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Ungültige Item-ID." }, { status: 400 });
  }

  const params = new URL(request.url).searchParams;
  const realm = params.get("realm") === "pvp" ? "pvp" : "normal";
  const faction = ["alliance", "horde", "neutral"].includes(params.get("faction") || "")
    ? (params.get("faction") as "alliance" | "horde" | "neutral")
    : "horde";
  const variantKey = params.get("variant") || "";
  const requestedPeriod = params.get("period") || "30d";
  const period = ["24h", "7d", "30d", "all"].includes(requestedPeriod) ? requestedPeriod : "30d";
  const [bkey = "", suffix = ""] = variantKey.split("|");

  try {
    const [houseData, itemData] = await Promise.all([
      getJson<{ sets: HouseSet[]; credit?: string; home?: string }>(API + "/houses?region=eu"),
      getJson<any>(API + "/item/" + id + "?region=eu&loc=de"),
    ]);

    const marketSet = houseData.sets.find((entry) => entry.ruleset === realm);
    if (!marketSet) throw new Error("Der gewählte Realm wurde bei Umbral Market nicht gefunden.");
    const houseId = marketSet.houses?.[faction];
    if (!houseId) throw new Error("Für diesen Markt wurde keine Auktionshaus-ID gefunden.");

    const prices = Array.isArray(itemData.prices) ? itemData.prices : [];
    const matchingPrices = prices.filter((price: any) =>
      String(price.set) === String(marketSet.set) &&
      String(price.faction) === faction &&
      String(price.bkey || "") === bkey &&
      String(price.sfx || "") === suffix
    );
    const selected = matchingPrices[0] || null;

    const historyUrl = API + "/history/" + id +
      "?region=eu&house=" + encodeURIComponent(String(houseId)) +
      "&period=" + encodeURIComponent(period) + (bkey ? "&bkey=" + encodeURIComponent(bkey) : "");
    const historyData = await getJson<any>(historyUrl);
    const fields: string[] = Array.isArray(historyData.fields) ? historyData.fields : [];
    const points = Array.isArray(historyData.points) ? historyData.points.map((point: any) => {
      if (Array.isArray(point)) {
        const row: Record<string, number> = {};
        fields.forEach((field, index) => { row[field] = numberValue(point[index]); });
        return row;
      }
      return point || {};
    }).map((point: any) => ({
      at: numberValue(point.ts) * 1000,
      minPrice: numberValue(point.minp),
      marketPrice: numberValue(point.mkt),
      medianPrice: numberValue(point.med),
      quantity: numberValue(point.qty),
    })).filter((point: any) => point.at > 0).sort((left: any, right: any) => left.at - right.at) : [];

    const allHouses = prices
      .filter((price: any) => String(price.set) === String(marketSet.set) &&
        String(price.bkey || "") === bkey && String(price.sfx || "") === suffix)
      .map((price: any) => ({
        faction: String(price.faction || ""),
        label: String(price.label || ""),
        house: String(price.house || ""),
        minPrice: numberValue(price.minp),
        marketPrice: numberValue(price.mkt),
        medianPrice: numberValue(price.med),
        quantity: numberValue(price.qty),
        auctions: numberValue(price.n),
        scannedAt: numberValue(price.scanned || price.ts),
      }));

    return NextResponse.json({
      item: itemData.item || { id, name: "Item " + id },
      selectedMarket: {
        realm: marketSet.label,
        faction,
        house: String(houseId),
        price: selected ? {
          minPrice: numberValue(selected.minp),
          marketPrice: numberValue(selected.mkt),
          medianPrice: numberValue(selected.med),
          quantity: numberValue(selected.qty),
          auctions: numberValue(selected.n),
          scannedAt: numberValue(selected.scanned || selected.ts),
        } : null,
      },
      houses: allHouses,
      tsm: itemData.tsm || null,
      history: points,
      historyPeriod: period,
      credit: "Data by Umbral Market",
      creditUrl: "https://umbralmarket.com/forever",
      itemUrl: "https://umbralmarket.com/forever/item/" + id,
    }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json(
      { error: "Item-Details konnten nicht geladen werden.", detail },
      { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
