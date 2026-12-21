import { NextResponse } from "next/server";

export const runtime = "nodejs";

type EverlootDrop = {
  sourceNpcId?: number;
  sourceObjectId?: number;
  itemId: number;
  kills: number;
  drops: number;
  rate: number;
  reporters: number;
  public: boolean;
  tier?: "reported" | "verified" | "confirmed";
  sourceName?: string;
  sourceNameTier?: "reported" | "verified" | "confirmed";
};

type DropsResponse = {
  dataAsOf: string | null;
  unreachable: boolean;
  rates: EverlootDrop[];
  attribution?: { credit?: string; licence?: string; licenceUrl?: string };
  totalRates?: number;
};

export async function GET() {
  try {
    let url: string | null = "https://everloot.app/api/rollups/drops?limit=500";
    let firstPage: DropsResponse | null = null;
    const allRates: EverlootDrop[] = [];
    let pages = 0;
    while (url && pages < 10) {
      const parsed = new URL(url);
      if (parsed.origin !== "https://everloot.app") throw new Error("Everloot lieferte einen ungültigen Folgelink.");
      const response = await fetch(parsed.toString(), {
        headers: { Accept: "application/json", "User-Agent": "Mantik-Live-Tracker/1.0" },
        next: { revalidate: 1800 },
      });
      const payload = await response.json() as DropsResponse & { error?: string; next?: string | null };
      if (!response.ok) {
        return NextResponse.json(
          { error: payload.error || "Everloot-Dropdaten konnten nicht geladen werden." },
          { status: response.status === 429 ? 503 : 502, headers: { "Cache-Control": "no-store" } }
        );
      }
      if (payload.unreachable) {
        return NextResponse.json(
          { error: "Everloot-Datenbank ist momentan nicht erreichbar. Leere Daten sind kein gemessener Nullwert." },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }
      if (!firstPage) firstPage = payload;
      allRates.push(...(payload.rates || []));
      url = payload.next || null;
      pages += 1;
    }

    const rates = allRates.filter((row) =>
      row.public === true &&
      Number.isInteger(row.itemId) && row.itemId > 0 &&
      (Number(row.sourceNpcId) > 0 || Number(row.sourceObjectId) > 0) &&
      Number.isFinite(row.rate) && row.rate >= 0 && row.rate <= 1
    );

    return NextResponse.json({
      dataAsOf: firstPage?.dataAsOf || null,
      rates,
      totalRates: firstPage?.totalRates ?? rates.length,
      attribution: firstPage?.attribution || {
        credit: "Data from Everloot (https://everloot.app), CC BY-SA 4.0.",
        licence: "CC BY-SA 4.0",
        licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      source: "https://everloot.app",
      pagesLoaded: pages,
    }, { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ error: "Farmdaten konnten nicht geladen werden.", detail }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
