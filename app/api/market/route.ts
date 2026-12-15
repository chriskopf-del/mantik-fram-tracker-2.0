import { NextResponse } from "next/server";

export const runtime = "nodejs";

const API = "https://umbralmarket.com/api/forever/v1";
const USER_AGENT = "Mantik-Farm-Ticker/0.1 (WoW Forever community dashboard)";

type HouseSet = {
  set: string;
  label: string;
  ruleset: string;
};

type ApiItems = {
  fields: string[];
  rows: unknown[][];
  ts?: number;
};

async function getJson<T>(url: string, forceRefresh = false): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept": "application/json" },
    // Reuse Umbral's response for five minutes instead of downloading all
    // realm/faction/localization payloads on every page visit.
    next: { revalidate: forceRefresh ? 0 : 300 }
  });
  if (!response.ok) throw new Error("Umbral Market returned HTTP " + response.status);
  return response.json() as Promise<T>;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const realm = params.get("realm") === "pvp" ? "pvp" : "normal";
  const requestedFaction = params.get("faction") || "all";
  const allowed = ["alliance", "horde", "neutral", "all"];
  const faction = allowed.includes(requestedFaction) ? requestedFaction : "all";
  const forceRefresh = params.get("refresh") === "1";

  try {
    const houses = await getJson<{ sets: HouseSet[] }>(API + "/houses?region=eu", forceRefresh);
    const marketSet = houses.sets.find((entry) => entry.ruleset === realm);
    if (!marketSet) {
      return NextResponse.json({ error: "Für diesen Realm wurde kein Auktionshaus gefunden." }, { status: 404, headers: { "Cache-Control": "no-store, max-age=0" } });
    }

    // Umbral Market's live endpoint exposes the combined "all" view by aggregating
    // the three faction houses. Keep this behavior: requesting faction=all directly
    // is not supported consistently by the live endpoint.
    const factions = faction === "all" ? ["alliance", "horde", "neutral"] : [faction];
    const responses = await Promise.all(factions.map(async (houseFaction) => ({
      houseFaction,
      data: await getJson<ApiItems>(
        API + "/items?region=eu&set=" + encodeURIComponent(marketSet.set) +
        "&faction=" + houseFaction + "&loc=de",
        forceRefresh
      ),
      englishData: await getJson<ApiItems>(
        API + "/items?region=eu&set=" + encodeURIComponent(marketSet.set) +
        "&faction=" + houseFaction + "&loc=en",
        forceRefresh
      )
    })));

    const byItem = new Map<string, Record<string, any>>();
    for (const entry of responses) {
      const indexes: Record<string, number> = {};
      entry.data.fields.forEach((field, index) => { indexes[field] = index; });
      const englishIndexes: Record<string, number> = {};
      entry.englishData.fields.forEach((field, index) => { englishIndexes[field] = index; });
      const englishNames = new Map<number, string>();
      for (const englishRow of entry.englishData.rows) {
        const englishId = Number(englishRow[englishIndexes.id]);
        if (Number.isFinite(englishId)) englishNames.set(englishId, String(englishRow[englishIndexes.name] || ""));
      }

      for (const row of entry.data.rows) {
        const id = Number(row[indexes.id]);
        if (!Number.isInteger(id) || id <= 0) continue;

        // Umbral returns separate rows for suffix/bonus variants of the same item ID.
        // Never merge these into one price: they are different auction products.
        const bkey = indexes.bkey === undefined ? "" : String(row[indexes.bkey] || "");
        const suffix = indexes.sfx === undefined ? "" : String(row[indexes.sfx] || "");
        const hasVariant = Boolean(bkey || suffix);
        const variantKey = hasVariant ? bkey + "|" + suffix : undefined;
        const mapKey = hasVariant ? id + "|" + variantKey : String(id);
        const baseName = String(row[indexes.name] || "Unbekanntes Item");
        const displayName = suffix && !baseName.endsWith(suffix) ? baseName + " " + suffix : baseName;
        const minPrice = Number(row[indexes.minp] || 0);
        const marketPrice = Number(row[indexes.mkt] || 0);
        const item = {
          id,
          ...(variantKey ? { variantKey } : {}),
          ...(suffix ? { suffix } : {}),
          name: displayName,
          nameEn: englishNames.get(id) || "",
          quality: Number(row[indexes.q] || 0),
          icon: String(row[indexes.icon] || ""),
          minPrice,
          marketPrice,
          medianPrice: Number(row[indexes.med] || 0),
          quantity: Number(row[indexes.qty] || 0),
          auctions: Number(row[indexes.n] || 0),
          change24h: Number(row[indexes.chg24] || 0),
          soldPerDay: Number(row[indexes.sold_per_day] || 0),
          factionPrices: {
            [entry.houseFaction]: { minPrice, marketPrice, quantity: Number(row[indexes.qty] || 0) }
          }
        };

        const previous = byItem.get(mapKey);
        if (!previous) {
          byItem.set(mapKey, item);
        } else {
          // Aggregate each displayed metric independently across the three faction houses:
          // minPrice is the lowest listing and marketPrice is the lowest market valuation.
          if (minPrice > 0 && (previous.minPrice <= 0 || minPrice < previous.minPrice)) previous.minPrice = minPrice;
          // Match the combined historical series: lowest market value across factions.
          if (marketPrice > 0 && (previous.marketPrice <= 0 || marketPrice < previous.marketPrice)) {
            previous.marketPrice = marketPrice;
            previous.change24h = item.change24h;
          }
          previous.quantity += item.quantity;
          previous.auctions += item.auctions;
          previous.factionPrices = { ...previous.factionPrices, ...item.factionPrices };
          if (!previous.nameEn && item.nameEn) previous.nameEn = item.nameEn;
        }
      }
    }

    const items = Array.from(byItem.values())
      .sort((a, b) => Number(b.marketPrice || 0) - Number(a.marketPrice || 0))
      .map((item) => ({
        ...item,
        url: "https://umbralmarket.com/forever/item/" + item.id
      }));

    return NextResponse.json({
      region: "eu",
      realm: marketSet.label,
      set: marketSet.set,
      faction,
      ts: Math.max(...responses.map((entry) => Number(entry.data.ts || 0))),
      items,
      credit: "Data by Umbral Market",
      home: "https://umbralmarket.com/forever"
    }, { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json(
      { error: "Marktdaten konnten nicht geladen werden.", detail },
      { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
