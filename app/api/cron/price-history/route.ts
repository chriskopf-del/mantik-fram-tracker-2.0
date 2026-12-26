import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

type MarketItem = {
  id: number;
  variantKey?: string;
  name: string;
  marketPrice: number;
  minPrice: number;
  quantity: number;
};

type MarketResponse = {
  items?: MarketItem[];
  error?: string;
};

type Combination = { realm: typeof realms[number]; faction: typeof factions[number] };
type MarketResult = Combination & { items: MarketItem[] };

const factions = ["all", "alliance", "horde", "neutral"] as const;
const realms = ["pve", "pvp"] as const;
const BATCH_SIZE = 500;
const WRITE_CONCURRENCY = 2;
const MAX_ATTEMPTS = 3;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unbekannter Fehler";
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  label: string
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(20000),
        cache: "no-store"
      });
      if (response.ok) return response;

      const detail = (await response.text()).slice(0, 500);
      const error = new Error(`${label}: HTTP ${response.status} ${detail}`);
      // Retrying a client error (except rate limiting) will not help.
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        throw Object.assign(error, { permanent: true });
      }
      lastError = error;
    } catch (error) {
      lastError = error;
      if (error && typeof error === "object" && "permanent" in error) throw error;
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`${label}: Anfrage fehlgeschlagen.`);
}

async function saveCombination(
  result: MarketResult,
  supabaseUrl: string,
  supabaseKey: string
): Promise<number> {
  const capturedAt = new Date().toISOString();
  const rows = result.items
    .filter(item => Number.isFinite(item.id) && item.id > 0 && Number.isFinite(item.marketPrice) && item.marketPrice > 0)
    .map(item => ({
      item_id: item.id,
      variant_key: item.variantKey || "",
      item_name: item.name,
      realm: result.realm,
      faction: result.faction,
      market_price: Math.round(item.marketPrice),
      min_price: Math.max(0, Math.round(item.minPrice || 0)),
      quantity: Math.max(0, Math.round(item.quantity || 0)),
      captured_at: capturedAt
    }));

  let inserted = 0;
  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const batch = rows.slice(start, start + BATCH_SIZE);
    await fetchWithRetry(
      `${supabaseUrl}/rest/v1/price_snapshots`,
      {
        method: "POST",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify(batch)
      },
      `Supabase ${result.realm}/${result.faction} Paket ${Math.floor(start / BATCH_SIZE) + 1}`
    );
    inserted += batch.length;
  }
  return inserted;
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET ist nicht konfiguriert." }, { status: 500 });
  }
  if (authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Supabase-Umgebungsvariablen fehlen." }, { status: 500 });
  }

  const combinations: Combination[] = realms.flatMap(realm =>
    factions.map(faction => ({ realm, faction }))
  );

  // Fetch every market independently. One upstream error must not discard the
  // successful responses for the other realm/faction combinations.
  const marketSettled = await Promise.allSettled(combinations.map(async ({ realm, faction }) => {
    const url = new URL("/api/market", request.url);
    url.searchParams.set("realm", realm);
    url.searchParams.set("faction", faction);
    url.searchParams.set("refresh", "1");

    const response = await fetchWithRetry(
      url.toString(),
      {},
      `Umbral Market ${realm}/${faction}`
    );
    const result = await response.json() as MarketResponse;
    if (!Array.isArray(result.items)) {
      throw new Error(result.error || `Keine gültige Item-Liste für ${realm}/${faction} erhalten.`);
    }
    return { realm, faction, items: result.items } satisfies MarketResult;
  }));

  const successfulMarkets: MarketResult[] = [];
  const failures: { realm: string; faction: string; stage: string; error: string }[] = [];

  marketSettled.forEach((settled, index) => {
    const combination = combinations[index];
    if (settled.status === "fulfilled") {
      successfulMarkets.push(settled.value);
    } else {
      const detail = errorMessage(settled.reason);
      console.error(`[price-history] Market fetch failed ${combination.realm}/${combination.faction}:`, detail);
      failures.push({ ...combination, stage: "market-fetch", error: detail });
    }
  });

  // Limit concurrent Supabase writers to avoid overwhelming PostgREST while
  // still allowing independent combinations to make progress.
  let nextIndex = 0;
  let inserted = 0;
  const saved: { realm: string; faction: string; items: number; snapshots: number }[] = [];

  const workers = Array.from(
    { length: Math.min(WRITE_CONCURRENCY, successfulMarkets.length) },
    async () => {
      while (nextIndex < successfulMarkets.length) {
        const index = nextIndex++;
        const result = successfulMarkets[index];
        try {
          const count = await saveCombination(result, supabaseUrl, supabaseKey);
          inserted += count;
          saved.push({
            realm: result.realm,
            faction: result.faction,
            items: result.items.length,
            snapshots: count
          });
          console.info(`[price-history] Saved ${result.realm}/${result.faction}: ${count} snapshots`);
        } catch (error) {
          const detail = errorMessage(error);
          console.error(`[price-history] Save failed ${result.realm}/${result.faction}:`, detail);
          failures.push({
            realm: result.realm,
            faction: result.faction,
            stage: "supabase-save",
            error: detail
          });
        }
      }
    }
  );

  await Promise.all(workers);

  let cleanup: "success" | "failed" | "skipped" = "skipped";
  try {
    const retentionCutoff = new Date(Date.now() - 92 * 24 * 60 * 60 * 1000).toISOString();
    const cleanupUrl = new URL(`${supabaseUrl}/rest/v1/price_snapshots`);
    cleanupUrl.searchParams.set("captured_at", `lt.${retentionCutoff}`);
    await fetchWithRetry(
      cleanupUrl.toString(),
      {
        method: "DELETE",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Prefer: "return=minimal"
        }
      },
      "Supabase Bereinigung alter Preisdaten"
    );
    cleanup = "success";
  } catch (error) {
    cleanup = "failed";
    const detail = errorMessage(error);
    console.error("[price-history] Retention cleanup failed:", detail);
    failures.push({ realm: "all", faction: "all", stage: "cleanup", error: detail });
  }

  const success = failures.length === 0;
  const responseBody = {
    success,
    partial: failures.length > 0 && saved.length > 0,
    combinationsRequested: combinations.length,
    combinationsSaved: saved.length,
    inserted,
    saved,
    failures,
    cleanup,
    retentionDays: 92,
    capturedAt: new Date().toISOString()
  };

  console.info("[price-history] Run summary:", JSON.stringify(responseBody));
  return NextResponse.json(responseBody, {
    status: success ? 200 : saved.length > 0 ? 207 : 502
  });
}
