"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ArrowUpDown, RefreshCw, TrendingUp, Coins, Package, Swords, CircleHelp, SlidersHorizontal, LoaderCircle, ChevronDown } from "lucide-react";
import MarketInsights from "./components/MarketInsights";

type Market = "pve" | "pvp" | null;
type Faction = "alliance" | "horde" | null;
type MarketItem = {
  id: number; variantKey?: string; suffix?: string; name: string; quality: number; icon: string; minPrice: number; marketPrice: number;
  quantity: number; auctions: number; change24h: number; soldPerDay: number; url: string;
};
type MarketResponse = { realm: string; ts: number; items: MarketItem[]; error?: string };
type FarmRate = { sourceNpcId?: number; sourceObjectId?: number; itemId: number; kills: number; drops: number; rate: number; reporters: number; public: boolean; tier?: string; sourceName?: string; sourceNameTier?: string };
type FarmResponse = { rates: FarmRate[]; dataAsOf: string | null; totalRates: number; attribution?: { credit?: string; licence?: string; licenceUrl?: string }; error?: string };
type FarmRow = { key: string; name: string; sourceType: "NPC" | "Objekt"; lootWindows: number; reporters: number; tier: string; expectedValue: number; items: { id: number; name: string; rate: number; drops: number; price: number }[] };
type PriceSnapshot = { at: number; price: number };
type PriceHistory = Record<string, PriceSnapshot[]>;
const itemHistoryKey = (item: MarketItem) => String(item.id) + "|" + (item.variantKey || "");

const gold = (copper: number) => {
  if (copper <= 0) return "—";
  const amount = Math.floor(copper / 100) / 100;
  const wholeGold = Number.isInteger(amount);
  return amount.toLocaleString("de-DE", {
    minimumFractionDigits: wholeGold ? 0 : 2,
    maximumFractionDigits: 2,
  }) + " G";
};
const hasReliableTrend = (item: MarketItem) => item.marketPrice >= 1000 && item.minPrice > 0 && item.quantity > 0 && Number.isFinite(item.change24h) && Math.abs(item.change24h) < 500;
// Daily snapshots run at a fixed time (02:00 UTC), not at the moment
// a visitor opens the dashboard. Allow a full day of drift for daily
// observations so valid snapshots are not mislabeled as missing.
const historicalTolerance = (days: number) =>
  (days === 30 ? 36 : 24) * 60 * 60 * 1000;

const historicalPrice = (history: PriceHistory, key: string, days: number, now: number) => {
  const target = now - days * 24 * 60 * 60 * 1000;
  const tolerance = historicalTolerance(days);
  const candidates = (history[key] || [])
    .filter(point => point.price > 0 && Number.isFinite(point.price) && Math.abs(point.at - target) <= tolerance)
    .sort((a, b) => Math.abs(a.at - target) - Math.abs(b.at - target))
    .slice(0, 3)
    .map(point => point.price)
    .sort((a, b) => a - b);
  if (!candidates.length) return null;
  const middle = Math.floor(candidates.length / 2);
  return candidates.length % 2 ? candidates[middle] : (candidates[middle - 1] + candidates[middle]) / 2;
};
const historicalChange = (history: PriceHistory, item: MarketItem, now: number) => {
  const previous = historicalPrice(history, itemHistoryKey(item), 1, now);
  if (previous === null || previous <= 0 || item.marketPrice <= 0) return null;
  return ((item.marketPrice - previous) / previous) * 100;
};
const historicalPriceForItem = (history: PriceHistory, item: MarketItem, days: number, now: number) =>
  historicalPrice(history, itemHistoryKey(item), days, now);
const historicalChangeForItem = (history: PriceHistory, item: MarketItem, now: number) =>
  historicalChange(history, item, now);
const historicalTrendAssessment = (history: PriceHistory, item: MarketItem, now: number) => {
  const change = historicalChange(history, item, now);
  if (change === null) return null;
  // Keep large moves visible as a warning, not as an ordinary market signal.
  return { change, suspicious: Math.abs(change) > 300 };
};
const historicalStatusForItem = (history: PriceHistory, item: MarketItem, days: number, now: number) =>
  historicalStatus(history, itemHistoryKey(item), days, now);
const historicalStatus = (history: PriceHistory, key: string, days: number, now: number) => {
  const points = history[key] || [];
  if (!points.length) return "Noch keine Daten";
  const target = now - days * 24 * 60 * 60 * 1000;
  const tolerance = historicalTolerance(days);
  if (points.some(point => Math.abs(point.at - target) <= tolerance)) return "";
  const oldest = Math.min(...points.map(point => point.at));
  if (oldest > target + tolerance) return "Historie wird gesammelt";
  return "Kein passender Snapshot";
};
const scanTime = (stamp: number) => stamp
  ? new Date(stamp * 1000).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })
  : "Noch nicht synchronisiert";

export default function Home() {
  const [market, setMarket] = useState<Market>(null);
  const [faction, setFaction] = useState<Faction>(null);
  const [query, setQuery] = useState("");
  const [tablePage, setTablePage] = useState(0);
  const pageSize = 100;
  const [sort, setSort] = useState("market");
  const [view, setView] = useState<"market" | "ranking" | "farms">("market");
  const [itemType, setItemType] = useState<"all" | "items" | "recipes">("all");
  const [onlyPotential, setOnlyPotential] = useState(false);
  const [data, setData] = useState<MarketResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);
  const [priceHistory, setPriceHistory] = useState<PriceHistory>({});
  const historyCacheRef = useRef<{ scope: string; histories: PriceHistory; loadedIds: Set<number> }>({ scope: "", histories: {}, loadedIds: new Set<number>() });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historySnapshotCount, setHistorySnapshotCount] = useState(0);
  const [farmData, setFarmData] = useState<FarmResponse | null>(null);
  const [farmLoading, setFarmLoading] = useState(false);
  const [farmError, setFarmError] = useState("");
  const [selectedItem, setSelectedItem] = useState<MarketItem | null>(null);
  const [itemDetail, setItemDetail] = useState<any>(null);
  const [itemDetailLoading, setItemDetailLoading] = useState(false);
  const [itemDetailError, setItemDetailError] = useState("");
  const [detailPeriod, setDetailPeriod] = useState<"24h" | "7d" | "30d" | "all">("30d");
  const [detailSelectedIndex, setDetailSelectedIndex] = useState<number | null>(null);
  const forceRefreshRef = useRef(false);



  useEffect(() => {
    let active = true;
    if (!market || !faction) {
      setData(null); setPriceHistory({}); setLoading(false); setError(""); setLastFetchedAt(null);
      return () => { active = false; };
    }
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const refreshParam = forceRefreshRef.current ? "&refresh=1" : "";
        forceRefreshRef.current = false;
        const response = await fetch("/api/market?realm=" + market + "&faction=" + faction + refreshParam);
        const result = await response.json() as MarketResponse;
        if (!response.ok) throw new Error(result.error || "Marktdaten konnten nicht geladen werden.");
        if (active) {
          setData(result);
          setLastFetchedAt(Date.now());
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unbekannter Fehler");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 30 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [market, faction, reload]);

  const items = useMemo(() => {
    const filtered = (data?.items || []).filter((item) => {
      const itemName = item.name.trim();
      const isRecipe = /^(rezept|recipe)\s*:/i.test(itemName);
      const matchesType = itemType === "all" || (itemType === "recipes" ? isRecipe : !isRecipe);
      return matchesType && itemName.toLowerCase().includes(query.toLowerCase());
    });
    return filtered.sort((a, b) => sort === "name"
      ? a.name.localeCompare(b.name, "de")
      : sort === "trend" ? Number(hasReliableTrend(b)) - Number(hasReliableTrend(a)) || (hasReliableTrend(b) ? b.change24h - a.change24h : 0)
      : view === "ranking" ? (b.marketPrice * b.soldPerDay) - (a.marketPrice * a.soldPerDay)
      : sort === "price" ? a.minPrice - b.minPrice : b.marketPrice - a.marketPrice
    );
  }, [data, query, sort, view, itemType]);

  const potentialByKey = useMemo(() => {
    const result = new Map<string, { score: number; discount: number; margin: number; volatility: number; reason: string }>();
    const now = Date.now();
    for (const item of data?.items || []) {
      if (item.marketPrice <= 0 || item.minPrice <= 0 || item.auctions < 1 || item.soldPerDay < 1) continue;
      const samples = (priceHistory[itemHistoryKey(item)] || []).filter(point => point.at >= now - 7 * 86400000 && point.price > 0).sort((a,b) => a.at-b.at);
      // A three-day baseline is not yet available for every tracked item.
      // Use at least 4 observations spanning 24h for a provisional score.
      if (samples.length < 4 || samples[samples.length-1].at - samples[0].at < 24 * 60 * 60 * 1000) continue;
      const sorted = samples.map(point=>point.price).sort((a,b)=>a-b);
      const mid = Math.floor(sorted.length/2);
      const median = sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
      if (median <= 0) continue;
      const discount = (median-item.marketPrice)/median*100;
      const netResale = median*0.95;
      const margin = (netResale-item.minPrice)/item.minPrice*100;
      const deviations = sorted.map(price=>Math.abs(price-median)).sort((a,b)=>a-b);
      const dm = Math.floor(deviations.length/2);
      const volatility = (deviations.length%2 ? deviations[dm] : (deviations[dm-1]+deviations[dm])/2)/median*100;
      const firstHalf = samples.filter(point=>point.at <= samples[0].at + (samples[samples.length-1].at-samples[0].at)/2).map(point=>point.price).sort((a,b)=>a-b);
      const secondHalf = samples.filter(point=>point.at > samples[0].at + (samples[samples.length-1].at-samples[0].at)/2).map(point=>point.price).sort((a,b)=>a-b);
      const firstMedian = firstHalf.length ? firstHalf[Math.floor(firstHalf.length/2)] : median;
      const secondMedian = secondHalf.length ? secondHalf[Math.floor(secondHalf.length/2)] : item.marketPrice;
      const recentChange = firstMedian>0 ? (secondMedian-firstMedian)/firstMedian*100 : 0;
      if (discount < 8 || margin < 8 || volatility > 45 || recentChange < -25) continue;
      const liquidity = Math.min(100,Math.round(Math.log10(1+item.soldPerDay)*35+Math.min(item.auctions,30)*1.5));
      const risk = Math.min(100,Math.round(volatility*1.5+Math.max(0,-recentChange)*1.2));
      const score = Math.min(100,Math.max(0,Math.round(margin*0.55+discount*0.25+liquidity*0.2-risk*0.25)));
      result.set(itemHistoryKey(item),{score,discount,margin,volatility,reason:score>=75?"Sehr interessant · vorläufig":score>=50?"Interessant · vorläufig":"Beobachten · vorläufig"});
    }
    return result;
  }, [data, priceHistory]);
  const displayedItems = onlyPotential ? items.filter(item=>(potentialByKey.get(itemHistoryKey(item))?.score || 0) >= 50) : items;
  const farmRows = useMemo(() => {
    const marketById = new Map<number, MarketItem>();
    for (const item of data?.items || []) {
      const previous = marketById.get(item.id);
      if (!previous || (!item.variantKey && previous.variantKey)) marketById.set(item.id, item);
    }
    const grouped = new Map<string, FarmRow>();
    for (const rate of farmData?.rates || []) {
      const item = marketById.get(rate.itemId);
      if (!item || item.marketPrice <= 0) continue;
      const isNpc = Number(rate.sourceNpcId) > 0;
      const sourceId = isNpc ? Number(rate.sourceNpcId) : Number(rate.sourceObjectId);
      const key = (isNpc ? "npc:" : "object:") + sourceId;
      let farm = grouped.get(key);
      if (!farm) {
        farm = {
          key,
          name: rate.sourceName || (isNpc ? "NPC #" : "Objekt #") + sourceId,
          sourceType: isNpc ? "NPC" : "Objekt",
          lootWindows: Number(rate.kills) || 0,
          reporters: Number(rate.reporters) || 0,
          tier: rate.tier || "reported",
          expectedValue: 0,
          items: [],
        };
        grouped.set(key, farm);
      }
      farm.lootWindows = Math.max(farm.lootWindows, Number(rate.kills) || 0);
      farm.reporters = Math.max(farm.reporters, Number(rate.reporters) || 0);
      if (rate.tier === "confirmed" || (rate.tier === "verified" && farm.tier === "reported")) farm.tier = rate.tier;
      const expected = Math.max(0, Number(rate.rate) || 0) * item.marketPrice;
      farm.expectedValue += expected;
      farm.items.push({ id: item.id, name: item.name, rate: Number(rate.rate) || 0, drops: Number(rate.drops) || 0, price: item.marketPrice });
    }
    return Array.from(grouped.values())
      .map(farm => ({ ...farm, items: farm.items.sort((a,b) => b.rate * b.price - a.rate * a.price) }))
      .sort((a,b) => b.expectedValue - a.expectedValue);
  }, [farmData, data]);

  const pageCount = Math.max(1, Math.ceil(displayedItems.length / pageSize));
  const visibleItems = displayedItems.slice(tablePage * pageSize, (tablePage + 1) * pageSize);
  const visibleHistoryIds = visibleItems.map(item => item.id).join(",");

  useEffect(() => {
    let active = true;
    const scope = market && faction ? market + "|" + faction : "";
    if (!scope) {
      historyCacheRef.current = { scope: "", histories: {}, loadedIds: new Set<number>() };
      setPriceHistory({});
      setHistoryLoading(false);
      setHistoryError("");
      setHistorySnapshotCount(0);
      return () => { active = false; };
    }
    if (historyCacheRef.current.scope !== scope) {
      historyCacheRef.current = { scope, histories: {}, loadedIds: new Set<number>() };
    }
    const loadHistory = async () => {
      if (!data?.items?.length) {
        setHistoryLoading(false);
        return;
      }

      const cache = historyCacheRef.current;
      const visibleIds = visibleHistoryIds ? visibleHistoryIds.split(",").map(Number).filter(Number.isFinite) : [];
      // Fetch the top-turnover set once per market. Later pages request only IDs
      // that are not already cached, instead of downloading the same 200 again.
      const initialIds = cache.loadedIds.size === 0
        ? [...data.items].sort((a,b) => (b.marketPrice * b.soldPerDay) - (a.marketPrice * a.soldPerDay)).slice(0, 200).map(item => item.id)
        : [];
      const requestedIds = Array.from(new Set([...visibleIds, ...initialIds]));
      const missingIds = requestedIds.filter(id => !cache.loadedIds.has(id)).slice(0, 300);

      setHistoryError("");
      if (!missingIds.length) {
        setPriceHistory(cache.histories);
        setHistorySnapshotCount(Object.values(cache.histories).reduce((sum, points) => sum + points.length, 0));
        setHistoryLoading(false);
        return;
      }

      setHistoryLoading(true);
      try {
        const response = await fetch("/api/price-history?realm=" + market + "&faction=" + faction + "&ids=" + missingIds.join(","));
        const payload = await response.json() as { snapshots?: { item_id: number; variant_key?: string; market_price: number; captured_at: string }[]; error?: string; detail?: string };
        if (!response.ok) throw new Error(payload.detail || payload.error || "Preishistorie konnte nicht geladen werden.");

        for (const row of payload.snapshots || []) {
          const itemId = Number(row.item_id);
          const at = new Date(row.captured_at).getTime();
          const price = Number(row.market_price);
          if (!Number.isFinite(itemId) || !Number.isFinite(at) || !Number.isFinite(price) || price <= 0) continue;
          const key = String(itemId) + "|" + (row.variant_key || "");
          const points = cache.histories[key] || (cache.histories[key] = []);
          if (!points.some(point => point.at === at)) points.push({ at, price });
        }
        for (const id of missingIds) cache.loadedIds.add(id);
        for (const points of Object.values(cache.histories)) points.sort((a,b) => a.at - b.at);

        const count = Object.values(cache.histories).reduce((sum, points) => sum + points.length, 0);
        if (active) {
          setPriceHistory({ ...cache.histories });
          setHistorySnapshotCount(count);
          if (count === 0) setHistoryError("Supabase hat für diese Markt-Auswahl keine passenden Snapshots zurückgegeben.");
        }
      } catch (err) {
        if (active) setHistoryError(err instanceof Error ? err.message : "Historische Preise konnten nicht geladen werden.");
      } finally {
        if (active) setHistoryLoading(false);
      }
    };
    void loadHistory();
    return () => { active = false; };
  }, [data, market, faction, visibleHistoryIds]);
  useEffect(() => {
    let active = true;
    const loadItemDetail = async () => {
      if (!selectedItem || !market || !faction) {
        setItemDetail(null);
        setItemDetailError("");
        return;
      }
      setItemDetailLoading(true);
      setItemDetailError("");
      setItemDetail(null);
      try {
        const params = new URLSearchParams({
          realm: market,
          faction,
          variant: selectedItem.variantKey || "",
          period: detailPeriod,
        });
        const response = await fetch("/api/item/" + selectedItem.id + "?" + params.toString());
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.detail || payload.error || "Item-Details konnten nicht geladen werden.");
        if (active) setItemDetail(payload);
      } catch (error) {
        if (active) setItemDetailError(error instanceof Error ? error.message : "Unbekannter Fehler");
      } finally {
        if (active) setItemDetailLoading(false);
      }
    };
    void loadItemDetail();
    return () => { active = false; };
  }, [selectedItem, market, faction, detailPeriod]);

  useEffect(() => { setDetailSelectedIndex(null); }, [selectedItem, detailPeriod]);

  useEffect(() => {
    let active = true;
    if (view !== "farms" || !market || !faction) return () => { active = false; };
    const loadFarmData = async () => {
      setFarmData(null);
      setFarmLoading(true);
      setFarmError("");
      try {
        const response = await fetch("/api/farm-ranking");
        const payload = await response.json() as FarmResponse;
        if (!response.ok) throw new Error(payload.error || "Farmdaten konnten nicht geladen werden.");
        if (active) setFarmData(payload);
      } catch (error) {
        if (active) setFarmError(error instanceof Error ? error.message : "Unbekannter Fehler");
      } finally {
        if (active) setFarmLoading(false);
      }
    };
    void loadFarmData();
    return () => { active = false; };
  }, [view, market, faction]);

  useEffect(() => { setTablePage(0); }, [query, sort, view, itemType, market, faction]);
  const best = items[0];
  const listingCount = (data?.items || []).reduce((sum, item) => sum + item.auctions, 0);
  const detailHistory = itemDetail?.history || [];
  const detailChartPoints = detailHistory.map((point: any) => ({
    at: Number(point.at || 0),
    price: Number(point.marketPrice || point.minPrice || 0),
    minPrice: Number(point.minPrice || 0),
    medianPrice: Number(point.medianPrice || 0),
    quantity: Number(point.quantity || 0),
  })).filter((point: any) => point.price > 0 && point.at > 0);
  const detailCurrentPrice = Number(itemDetail?.selectedMarket?.price?.marketPrice || 0);
  const detailPrices = [...detailChartPoints.map((point: any) => point.price), detailCurrentPrice].filter((price: number) => price > 0);
  const detailMin = detailPrices.length ? Math.min(...detailPrices) : 0;
  const detailMax = detailPrices.length ? Math.max(...detailPrices) : 0;
  const detailY = (price: number) => detailMax === detailMin ? 100 : 184 - ((price - detailMin) / (detailMax - detailMin)) * 160;
  const detailX = (index: number) => detailChartPoints.length < 2 ? 300 : 12 + index / (detailChartPoints.length - 1) * 576;
  const detailLine = detailChartPoints.map((point: any, index: number) => detailX(index).toFixed(1) + "," + detailY(point.price).toFixed(1)).join(" ");
  const activeDetailPoint = detailSelectedIndex === null ? null : detailChartPoints[detailSelectedIndex] || null;
  const previousDetailPoint = detailSelectedIndex !== null && detailSelectedIndex > 0 ? detailChartPoints[detailSelectedIndex - 1] : null;
  const detailPointChange = activeDetailPoint && previousDetailPoint && previousDetailPoint.price > 0
    ? ((activeDetailPoint.price - previousDetailPoint.price) / previousDetailPoint.price) * 100 : null;
  const selectDetailPoint = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!detailChartPoints.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const index = Math.round(relativeX * (detailChartPoints.length - 1));
    setDetailSelectedIndex(index);
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Mantik’s Live Tracker home">
          <span className="brand-mark">M</span>
          <span className="brand-copy"><strong>MANTIK’S</strong><small>LIVE TRACKER</small></span>
        </a>
        <div className="topbar-right">
          <span className="realm-label"><span className={error ? "status-dot offline" : "status-dot"} /> WOW FOREVER <span className="muted">/</span> EU</span>
          <button className="icon-button" title="Information"><CircleHelp size={17} /></button>
        </div>
      </header>

      <section className="hero">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> LIVE MARKET INTELLIGENCE <span className="eyebrow-line" /></div>
          <h1>LIVE <span>TRACKER</span></h1>
          <p className="hero-subtitle">Find the most profitable farms in Azeroth.</p>
        </div>
        <div className="hero-meta">
          <div className={error ? "live-pill offline-pill" : "live-pill"}><span className="status-dot" /> {error ? "API VERBINDUNG FEHLGESCHLAGEN" : loading ? "MARKTDATEN WERDEN GELADEN" : "MARKTDATEN VERBUNDEN"}</div>
          <small>Datenstand Quelle: {scanTime(data?.ts || 0)}</small>
          <small>Zuletzt abgerufen: {lastFetchedAt ? new Date(lastFetchedAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "Noch nicht abgerufen"}</small>
        </div>
      </section>

      <section className="market-panel">
        <div className="market-switch" role="group" aria-label="Realm type">
          <button type="button" aria-pressed={market === "pve"} className={market === "pve" ? "active" : ""} onClick={() => setMarket("pve")}>EU PvE</button>
          <button type="button" aria-pressed={market === "pvp"} className={market === "pvp" ? "active" : ""} onClick={() => setMarket("pvp")}>EU PvP</button>
        </div>
        <div className="faction-switch" role="group" aria-label="Auction house faction">
          {(["horde", "alliance"] as Faction[]).map((value) => (
            <button type="button" key={value} aria-pressed={faction === value} className={faction === value ? "selected" : ""} onClick={() => setFaction(value)}>
              {value === "alliance" ? "Allianz" : "Horde"}
            </button>
          ))}
        </div>
      </section>

      {market && faction ? <MarketInsights items={data?.items || []} realm={market} faction={faction} priceHistory={priceHistory} /> : <section className="content-card selection-prompt"><div className="section-kicker">MARKTAUSWAHL</div><h2>Wähle deinen Markt</h2><p>Wähle zuerst EU PvE oder EU PvP und anschließend Horde oder Allianz. Erst danach laden wir Marktdaten und Preishistorie.</p></section>}

      {market && faction && error && <div className="error-banner">{error} <button onClick={() => setReload((value) => value + 1)}>Erneut versuchen</button></div>}

      {market && faction && <section className="stats-grid">
        <article className="stat-card"><div className="stat-icon gold"><Coins size={18} /></div><div><span>TOP ITEM MARKTWERT</span><strong>{loading ? "…" : gold(best?.marketPrice || 0)}</strong><small>{best?.name || "Höchster Marktwert"}</small></div></article>
        <article className="stat-card"><div className="stat-icon blue"><TrendingUp size={18} /></div><div><span>PREIS-TREND</span><strong>{best && historicalChangeForItem(priceHistory, best, Date.now()) !== null && historicalChangeForItem(priceHistory, best, Date.now()) !== 0 ? ((historicalChangeForItem(priceHistory, best, Date.now()) as number) > 0 ? "+" : "") + (historicalChangeForItem(priceHistory, best, Date.now()) as number).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + "%" : "—"}</strong><small>24h aus unseren Supabase-Snapshots</small></div></article>
        <article className="stat-card"><div className="stat-icon purple"><Package size={18} /></div><div><span>ITEMS IM MARKT</span><strong>{loading ? "…" : (data?.items.length || 0).toLocaleString("de-DE")}</strong><small>Unterschiedliche Items</small></div></article>
        <article className="stat-card"><div className="stat-icon red"><Swords size={18} /></div><div><span>ANGEBOTE</span><strong>{loading ? "…" : listingCount.toLocaleString("de-DE")}</strong><small>Auktionen im Markt</small></div></article>
      </section>}

      {market && faction && <section className="content-card">
        <div className="content-heading">
          <div><div className="section-kicker">{view === "ranking" ? "HANDELSWERT-RANKING" : view === "farms" ? "FARM-RANKING · EVERLOOT" : "MARKTÜBERSICHT"}</div><h2>{view === "ranking" ? "Welche Items werden stark gehandelt?" : view === "farms" ? "Welche Quellen liefern wertvolle Drops?" : "Items & Marktpotenzial"}</h2><p>{view === "ranking" ? "Sortiert nach geschätztem täglichem Handelswert: Marktwert × Verkäufe pro Tag." : view === "farms" ? "Beobachtete Drop-Raten aus Everloot, bewertet mit den aktuellen AH-Marktwerten deiner Auswahl." : "Echte Auktionshausdaten aus WoW Forever. Preise in Gold. Historische Preise aus der gemeinsamen Preisdatenbank."}</p></div>
          <button className="refresh-button" onClick={() => { forceRefreshRef.current = true; setReload((value) => value + 1); }} disabled={loading}><RefreshCw size={15} className={loading ? "spin" : ""} /> {loading ? "Lädt…" : "Preise aktualisieren"}</button>
        </div>
        {historyError && <div className="error-banner">Historie: {historyError}</div>}
        {!historyError && !historyLoading && historySnapshotCount > 0 && <div className="table-footer"><span>{historySnapshotCount.toLocaleString("de-DE")} historische Preispunkte für diese Auswahl geladen.</span></div>}
        <div className="view-tabs" role="group" aria-label="Ansicht">
          <button type="button" className={view === "market" ? "active" : ""} onClick={() => setView("market")}>Marktübersicht</button>
          <button type="button" className={view === "ranking" ? "active" : ""} onClick={() => setView("ranking")}>Handelswert-Ranking</button>
          <button type="button" className={view === "farms" ? "active" : ""} onClick={() => setView("farms")}>Farm-Ranking</button>
        </div>
        {view !== "farms" && <>
        <div className="view-tabs item-type-tabs" role="group" aria-label="Item-Typ">
          <button type="button" className={itemType === "all" ? "active" : ""} onClick={() => setItemType("all")}>Alle Items</button>
          <button type="button" className={itemType === "items" ? "active" : ""} onClick={() => setItemType("items")}>Normale Items</button>
          <button type="button" className={itemType === "recipes" ? "active" : ""} onClick={() => setItemType("recipes")}>Rezepte</button>
        </div>
        <div className="toolbar">
          <label className="search-box"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Items suchen..." /></label>
          
          <button type="button" className={onlyPotential ? "active potential-filter" : "potential-filter"} aria-pressed={onlyPotential} onClick={() => { setOnlyPotential(value => !value); setTablePage(0); }}>✦ Nur interessante Items</button>
          <div className="sort-tabs" role="group" aria-label="Sortierung">
            <span className="sort-label"><ArrowUpDown size={14} /> SORTIEREN:</span>
            <button type="button" aria-pressed={sort === "market"} className={sort === "market" ? "active" : ""} onClick={() => setSort("market")}>Marktwert</button>
            <button type="button" aria-pressed={sort === "price"} className={sort === "price" ? "active" : ""} onClick={() => setSort("price")}>Niedrigster Preis</button>
            <button type="button" aria-pressed={sort === "name"} className={sort === "name" ? "active" : ""} onClick={() => setSort("name")}>Name</button>
            <button type="button" aria-pressed={sort === "trend"} className={sort === "trend" ? "active" : ""} onClick={() => setSort("trend")}>24h-Trend</button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>{view === "ranking" ? "RANG / ITEM" : "ITEM"}</th>{view === "ranking" && <th>HANDELSWERT / TAG</th>}<th>POTENZIAL</th><th>NIEDRIGSTER PREIS</th><th>MARKTWERT</th><th>PREIS VOR 24H</th><th>PREIS VOR 3D</th><th>PREIS VOR 7D</th><th>PREIS VOR 30D</th><th>24H-TREND</th><th>ANGEBOT</th><th>VERKÄUFE / TAG</th></tr></thead>
            <tbody>
              {visibleItems.map((item, visibleIndex) => (
                <tr key={item.id + "|" + (item.variantKey || "")}>
                  <td><div className="item-cell">{view === "ranking" && <span className="rank-number">#{tablePage * pageSize + visibleIndex + 1}</span>}<img className="item-icon-image" src={item.icon ? "https://wow.zamimg.com/images/wow/icons/large/" + item.icon + ".jpg" : ""} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} /><div><button type="button" className="item-link item-detail-trigger" onClick={() => setSelectedItem(item)}><strong>{item.name}</strong></button>{view === "ranking" && <span className={/^(rezept|recipe)\\s*:/i.test(item.name.trim()) ? "item-kind-badge recipe-kind" : "item-kind-badge farm-kind"}>{/^(rezept|recipe)\\s*:/i.test(item.name.trim()) ? "Rezept" : "Farm-Item"}</span>}<small>Item-ID {item.id}</small></div></div></td>
                  <>{view === "ranking" && <td className="ranking-value">{gold(item.marketPrice * item.soldPerDay)}<small> geschätzter Handelswert/Tag</small></td>}<td className="potential-cell">{potentialByKey.has(itemHistoryKey(item)) ? <><strong className={potentialByKey.get(itemHistoryKey(item))!.score>=75?"potential-high":potentialByKey.get(itemHistoryKey(item))!.score>=50?"potential-mid":"potential-low"}>{potentialByKey.get(itemHistoryKey(item))!.score}/100</strong><small>{potentialByKey.get(itemHistoryKey(item))!.reason}</small></> : <span title="Noch nicht genügend Preispunkte für eine belastbare Bewertung">Historie fehlt</span>}</td><td className="price-cell">{gold(item.minPrice)}</td></>
                  <td>{gold(item.marketPrice)}</td>
                  <td className="historical-price-cell">{historicalPriceForItem(priceHistory, item, 1, Date.now()) !== null ? gold(historicalPriceForItem(priceHistory, item, 1, Date.now()) as number) : historyLoading ? "…" : <span className="history-status" title="Für diesen Zeitraum liegt noch kein passender Preispunkt vor.">{historicalStatusForItem(priceHistory, item, 1, Date.now())}</span>}</td>
                  <td className="historical-price-cell">{historicalPriceForItem(priceHistory, item, 3, Date.now()) !== null ? gold(historicalPriceForItem(priceHistory, item, 3, Date.now()) as number) : historyLoading ? "…" : <span className="history-status" title="Für diesen Zeitraum liegt noch kein passender Preispunkt vor.">{historicalStatusForItem(priceHistory, item, 3, Date.now())}</span>}</td><td className="historical-price-cell">{historicalPriceForItem(priceHistory, item, 7, Date.now()) !== null ? gold(historicalPriceForItem(priceHistory, item, 7, Date.now()) as number) : historyLoading ? "…" : <span className="history-status" title="Für diesen Zeitraum liegt noch kein passender Preispunkt vor.">{historicalStatusForItem(priceHistory, item, 7, Date.now())}</span>}</td>
                  <td className="historical-price-cell">{historicalPriceForItem(priceHistory, item, 30, Date.now()) !== null ? gold(historicalPriceForItem(priceHistory, item, 30, Date.now()) as number) : historyLoading ? "…" : <span className="history-status" title="Für diesen Zeitraum liegt noch kein passender Preispunkt vor.">{historicalStatusForItem(priceHistory, item, 30, Date.now())}</span>}</td>
                  <td className={historicalTrendAssessment(priceHistory, item, Date.now()) === null ? "muted" : historicalTrendAssessment(priceHistory, item, Date.now())!.suspicious ? "muted" : historicalTrendAssessment(priceHistory, item, Date.now())!.change > 0 ? "trend-up" : "trend-down"} title={historicalTrendAssessment(priceHistory, item, Date.now())?.suspicious ? "Ungewöhnlich großer Preissprung. Vor einer Handelsentscheidung bitte Angebote und weitere Snapshots prüfen. Rohwert: " + historicalTrendAssessment(priceHistory, item, Date.now())!.change.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + "%" : undefined}>{historicalTrendAssessment(priceHistory, item, Date.now()) === null ? "—" : historicalTrendAssessment(priceHistory, item, Date.now())!.suspicious ? "Prüfen" : (historicalTrendAssessment(priceHistory, item, Date.now())!.change > 0 ? "+" : "") + historicalTrendAssessment(priceHistory, item, Date.now())!.change.toLocaleString("de-DE", { maximumFractionDigits: 1 }) + "%"}</td>
                  <td>{item.quantity.toLocaleString("de-DE")} <span className="muted">({item.auctions} AH)</span></td>
                  <td>{item.soldPerDay ? item.soldPerDay.toLocaleString("de-DE", { maximumFractionDigits: 1 }) : "—"}</td>
                </tr>
              ))}
              {loading && <tr><td colSpan={view === "ranking" ? 11 : 10} className="empty-state"><LoaderCircle className="spin" size={18} /> Marktdaten werden geladen…</td></tr>}
              {!loading && !items.length && <tr><td colSpan={view === "ranking" ? 10 : 9} className="empty-state">Keine Items gefunden.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-pagination">
          <span>{displayedItems.length.toLocaleString("de-DE")} Items · Seite {tablePage + 1} von {pageCount} · jeweils {pageSize} Einträge</span>
          <div>
            <button type="button" onClick={() => setTablePage(value => Math.max(0, value - 1))} disabled={tablePage === 0}>Zurück</button>
            <button type="button" onClick={() => setTablePage(value => Math.min(pageCount - 1, value + 1))} disabled={tablePage >= pageCount - 1}>Weiter</button>
          </div>
        </div>
        <div className="table-footer"><span>{displayedItems.length.toLocaleString("de-DE")} Items angezeigt · {data?.realm || market.toUpperCase()}</span><span className="demo-note">{view === "ranking" ? "HANDELSWERT / TAG · KEIN FARM-GEWINN" : "ECHTE MARKTDATEN"}</span></div>
        </>}
        {view === "farms" && <div className="farm-ranking-panel">
          <div className="table-footer"><span>{farmData?.totalRates?.toLocaleString("de-DE") || 0} veröffentlichte Drop-Raten · {farmRows.length} Quellen mit Preisen</span><span className="demo-note">KEINE GOLD / STUNDE SCHÄTZUNG</span></div>
          {farmError && <div className="error-banner">{farmError}</div>}
          {farmLoading && <div className="empty-state"><LoaderCircle className="spin" size={18} /> Everloot-Dropdaten werden geladen…</div>}
          {!farmLoading && !farmError && <div className="table-wrap">
            <table>
              <thead><tr><th>RANG / FARM-QUELLE</th><th>TYP</th><th>LOOT-FENSTER</th><th>REPORTER</th><th>ERWARTETER MARKTWERT / FENSTER</th><th>WERTVOLLE DROPS</th></tr></thead>
              <tbody>
                {farmRows.map((farm, index) => <tr key={farm.key}>
                  <td><div className="item-cell"><span className="rank-number">#{index + 1}</span><div><strong>{farm.name}</strong><small>{farm.key.toUpperCase()} · {farm.tier}</small></div></div></td>
                  <td>{farm.sourceType}</td>
                  <td>{farm.lootWindows.toLocaleString("de-DE")}</td>
                  <td>{farm.reporters.toLocaleString("de-DE")}</td>
                  <td className="ranking-value">{gold(farm.expectedValue)}<small> statistischer Erwartungswert je Loot-Fenster</small></td>
                  <td>{farm.items.slice(0, 4).map(item => <div key={item.id} className="farm-drop-line"><span>{item.name}</span><small>{(item.rate * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 })}% · {gold(item.price)}</small></div>)}</td>
                </tr>)}
                {!farmRows.length && <tr><td colSpan={6} className="empty-state">Noch keine passenden Drop-Raten mit aktuellem Marktpreis gefunden.</td></tr>}
              </tbody>
            </table>
          </div>}
          <div className="farm-ranking-note">Die Drop-Raten beruhen auf beobachteten Loot-Fenstern, nicht auf bestätigten Kills. Der angezeigte Wert ist die Summe aus Drop-Rate × aktuellem Marktwert und kein Gold-pro-Stunde-Wert. Daten: <a href="https://everloot.app" target="_blank" rel="noreferrer">Everloot</a> · {farmData?.attribution?.credit || "Data from Everloot (https://everloot.app), CC BY-SA 4.0."}</div>
        </div>}
      </section>}

      {selectedItem && <div className="item-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedItem(null); }}>
        <section className="item-detail-modal" role="dialog" aria-modal="true" aria-labelledby="item-detail-title">
          <div className="item-detail-header">
            <div className="item-detail-title">
              <img src={selectedItem.icon ? "https://wow.zamimg.com/images/wow/icons/large/" + selectedItem.icon + ".jpg" : ""} alt="" />
              <div><span className="section-kicker">ITEM INTELLIGENCE · ITEM-ID {selectedItem.id}</span><h2 id="item-detail-title">{selectedItem.name}</h2><a href={"https://umbralmarket.com/forever/item/" + selectedItem.id} target="_blank" rel="noreferrer">Umbral Market öffnen ↗</a></div>
            </div>
            <button type="button" className="item-detail-close" aria-label="Schließen" onClick={() => setSelectedItem(null)}>×</button>
          </div>
          {itemDetailLoading ? <div className="item-detail-message">Marktdaten und Preisverlauf werden geladen…</div> : itemDetailError ? <div className="error-banner">{itemDetailError}</div> : itemDetail && <>
            <div className="item-detail-metrics">
              <article><small>NIEDRIGSTER PREIS</small><strong>{gold(itemDetail.selectedMarket?.price?.minPrice || 0)}</strong></article>
              <article><small>MARKTWERT</small><strong>{gold(itemDetail.selectedMarket?.price?.marketPrice || 0)}</strong></article>
              <article><small>MEDIAN</small><strong>{gold(itemDetail.selectedMarket?.price?.medianPrice || 0)}</strong></article>
              <article><small>ANGEBOTE</small><strong>{Number(itemDetail.selectedMarket?.price?.auctions || 0).toLocaleString("de-DE")}</strong><span>{Number(itemDetail.selectedMarket?.price?.quantity || 0).toLocaleString("de-DE")} Stück</span></article>
            </div>
            <div className="item-detail-section">
              <div className="item-detail-section-heading"><div><h3>Preisentwicklung</h3><p>Umbral Market · {detailPeriod === "24h" ? "letzte 24 Stunden" : detailPeriod === "7d" ? "letzte 7 Tage" : detailPeriod === "30d" ? "letzte 30 Tage" : "gesamter verfügbarer Verlauf"}</p></div><span>{detailHistory.length} Datenpunkte</span></div>
              <div className="item-detail-periods" role="group" aria-label="Zeitraum der Preishistorie">
                {(["24h", "7d", "30d", "all"] as const).map((period) => <button key={period} type="button" className={detailPeriod === period ? "active" : ""} onClick={() => setDetailPeriod(period)}>{period === "all" ? "Gesamt" : period}</button>)}
              </div>
              {detailLine ? <div className="item-detail-chart">
                <svg viewBox="0 0 600 200" role="img" aria-label={"Interaktive Preisentwicklung " + detailPeriod}
                  onPointerMove={selectDetailPoint} onPointerDown={selectDetailPoint}
                  onPointerLeave={(event) => { if (event.pointerType === "mouse") setDetailSelectedIndex(null); }}
                  style={{ touchAction: "pan-y", cursor: "crosshair" }}>
                  <line x1="12" y1="24" x2="588" y2="24" /><line x1="12" y1="104" x2="588" y2="104" /><line x1="12" y1="184" x2="588" y2="184" />
                  <polyline points={detailLine} />
                  {detailCurrentPrice > 0 && <><line className="item-detail-current-line" x1="12" y1={detailY(detailCurrentPrice)} x2="588" y2={detailY(detailCurrentPrice)} /><text className="item-detail-current-label" x="584" y={Math.max(14, detailY(detailCurrentPrice)-7)} textAnchor="end">Aktuell {gold(detailCurrentPrice)}</text></>}
                  {activeDetailPoint && <><line className="item-detail-hover-line" x1={detailX(detailSelectedIndex!)} y1="12" x2={detailX(detailSelectedIndex!)} y2="188" /><circle className="item-detail-hover-dot" cx={detailX(detailSelectedIndex!)} cy={detailY(activeDetailPoint.price)} r="5" /></>}
                  <rect x="12" y="12" width="576" height="176" fill="transparent" />
                </svg>
                {activeDetailPoint && <div className="item-detail-hover-card" aria-live="polite">
                  <div><small>{new Date(activeDetailPoint.at).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })}</small><strong>{gold(activeDetailPoint.price)}</strong></div>
                  <div><small>ÄNDERUNG ZUM VORHERIGEN PUNKT</small><strong className={detailPointChange === null ? "" : detailPointChange >= 0 ? "trend-up" : "trend-down"}>{detailPointChange === null ? "Kein Vergleichswert" : (detailPointChange > 0 ? "+" : "") + detailPointChange.toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " %"}</strong></div>
                  {previousDetailPoint && <div><small>VORHERIGER PREIS</small><strong>{gold(previousDetailPoint.price)}</strong></div>}
                  {activeDetailPoint.quantity > 0 && <div><small>ANGEBOTENE STÜCK</small><strong>{activeDetailPoint.quantity.toLocaleString("de-DE")}</strong></div>}
                </div>}
                <div className="item-detail-chart-hint">Punkt auf der Linie antippen oder mit der Maus darüberfahren, um den Preisverlauf zu erkunden.</div>
                <div className="item-detail-chart-labels"><span>{gold(detailMin)}</span><span>{gold(detailMax)}</span></div>
                <div className="item-detail-chart-legend"><span><i className="history-legend-line" /> Historischer Preis</span><span><i className="current-legend-line" /> Aktueller Marktwert</span></div>
              </div> : <div className="item-detail-message">Für diesen Zeitraum liegen keine historischen Umbral-Daten vor.</div>}
            </div>
            <div className="item-detail-section">
              <div className="item-detail-section-heading"><div><h3>Auktionshausvergleich</h3><p>{itemDetail.selectedMarket?.realm || "EU"} · gleiche Item-Variante</p></div></div>
              <div className="item-detail-houses">
                {(itemDetail.houses || []).map((house: any, index: number) => <div key={house.faction + "-" + index}>
                  <span>{house.faction === "alliance" ? "Allianz" : house.faction === "horde" ? "Horde" : house.faction === "neutral" ? "Blackwater" : house.faction}</span>
                  <strong>{gold(house.marketPrice)}</strong><small>{Number(house.auctions || 0)} Auktionen · {Number(house.quantity || 0)} Stück</small>
                </div>)}
                {!itemDetail.houses?.length && <div className="item-detail-message">Keine passenden Hausdaten für diese Variante gefunden.</div>}
              </div>
            </div>
            <div className="item-detail-sales">
              <div><small>VERKÄUFE / TAG</small><strong>{Number(itemDetail.tsm?.sold_per_day || 0).toLocaleString("de-DE", { maximumFractionDigits: 1 })}</strong></div>
              <div><small>VERKAUFSRATE</small><strong>{itemDetail.tsm?.sale_rate == null ? "—" : (Number(itemDetail.tsm.sale_rate) * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + "%"}</strong></div>
              <div><small>DATENQUELLE</small><strong><a href={itemDetail.creditUrl} target="_blank" rel="noreferrer">{itemDetail.credit || "Umbral Market"} ↗</a></strong></div>
            </div>
          </>}
        </section>
      </div>}

      <footer><span>MANTIK’S LIVE TRACKER</span><span>Community-Projekt für WoW Forever</span><a href="https://umbralmarket.com/forever" target="_blank" rel="noreferrer">Data by Umbral Market</a></footer>
    </main>
  );
}
