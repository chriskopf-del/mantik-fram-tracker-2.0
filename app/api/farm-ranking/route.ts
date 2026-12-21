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
    const response = await fetch("https://everloot.app/api/rollups/drops?limit=500", {
      headers: { Accept: "application/json", "User-Agent": "Mantik-Live-Tracker/1.0" },
      next: { revalidate: 1800 },
    });
    const payload = await response.json() as DropsResponse & { error?: string };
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

    const rates = (payload.rates || []).filter((row) =>
      row.public === true &&
      Number.isInteger(row.itemId) && row.itemId > 0 &&
      (Number(row.sourceNpcId) > 0 || Number(row.sourceObjectId) > 0) &&
      Number.isFinite(row.rate) && row.rate >= 0 && row.rate <= 1
    );

    return NextResponse.json({
      dataAsOf: payload.dataAsOf,
      rates,
      totalRates: payload.totalRates ?? rates.length,
      attribution: payload.attribution || {
        credit: "Data from Everloot (https://everloot.app), CC BY-SA 4.0.",
        licence: "CC BY-SA 4.0",
        licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      source: "https://everloot.app",
    }, { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unbekannter Fehler";
    return NextResponse.json({ error: "Farmdaten konnten nicht geladen werden.", detail }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
