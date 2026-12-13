"use client";

import { useMemo, useState } from "react";
import {
  Search, ChevronDown, ArrowUpDown, RefreshCw, TrendingUp,
  Coins, Package, Swords, CircleHelp, SlidersHorizontal
} from "lucide-react";

type Market = "PvE" | "PvP";
type Faction = "All" | "Alliance" | "Horde" | "Neutral";

const demoItems = [
  { id: 1, name: "Righteous Orb", type: "Trade Goods", source: "Stratholme", price: "—", trend: "—", stock: "—", rate: "—", icon: "✦" },
  { id: 2, name: "Black Lotus", type: "Herbs", source: "World Drop", price: "—", trend: "—", stock: "—", rate: "—", icon: "❀" },
  { id: 3, name: "Essence of Air", type: "Elemental", source: "Silithus", price: "—", trend: "—", stock: "—", rate: "—", icon: "◈" },
  { id: 4, name: "Arcane Crystal", type: "Ore", source: "Mining", price: "—", trend: "—", stock: "—", rate: "—", icon: "◇" },
  { id: 5, name: "Large Brilliant Shard", type: "Enchanting", source: "Disenchanting", price: "—", trend: "—", stock: "—", rate: "—", icon: "✧" },
  { id: 6, name: "Devilsaur Leather", type: "Leather", source: "Un'Goro Crater", price: "—", trend: "—", stock: "—", rate: "—", icon: "⬡" },
  { id: 7, name: "Elemental Fire", type: "Elemental", source: "Un'Goro Crater", price: "—", trend: "—", stock: "—", rate: "—", icon: "♨" },
  { id: 8, name: "Living Essence", type: "Elemental", source: "Felwood", price: "—", trend: "—", stock: "—", rate: "—", icon: "❋" }
];

export default function Home() {
  const [market, setMarket] = useState<Market>("PvE");
  const [faction, setFaction] = useState<Faction>("All");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All items");
  const [sort, setSort] = useState("Farm value");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const items = useMemo(() => demoItems.filter(item =>
    item.name.toLowerCase().includes(query.toLowerCase()) ||
    item.source.toLowerCase().includes(query.toLowerCase())
  ), [query]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Mantik Farm Ticker home">
          <span className="brand-mark">M</span>
          <span className="brand-copy"><strong>MANTIK</strong><small>FARM TICKER</small></span>
        </a>
        <div className="topbar-right">
          <span className="realm-label"><span className="status-dot" /> WOW FOREVER <span className="muted">/</span> EU</span>
          <button className="icon-button" title="Information"><CircleHelp size={17} /></button>
        </div>
      </header>

      <section className="hero">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> MARKET INTELLIGENCE <span className="eyebrow-line" /></div>
          <h1>FARM <span>TICKER</span></h1>
          <p className="hero-subtitle">Find the most profitable farms in Azeroth.</p>
        </div>
        <div className="hero-meta">
          <div className="live-pill"><span className="status-dot" /> DATA CONNECTION PENDING</div>
          <small>Letzter Datenstand: {lastUpdated ?? "Noch nicht synchronisiert"}</small>
        </div>
      </section>

      <section className="market-panel">
        <div className="market-switch" role="group" aria-label="Realm type">
          <button className={market === "PvE" ? "active" : ""} onClick={() => setMarket("PvE")}>EU PvE</button>
          <button className={market === "PvP" ? "active" : ""} onClick={() => setMarket("PvP")}>EU PvP</button>
        </div>
        <div className="faction-switch" role="group" aria-label="Auction house faction">
          {(["All", "Alliance", "Horde", "Neutral"] as Faction[]).map(value => (
            <button key={value} className={faction === value ? "selected" : ""} onClick={() => setFaction(value)}>
              {value === "All" ? "Alle" : value === "Alliance" ? "Allianz" : value === "Horde" ? "Horde" : "Neutral"}
            </button>
          ))}
        </div>
      </section>

      <section className="stats-grid">
        <article className="stat-card"><div className="stat-icon gold"><Coins size={18} /></div><div><span>TOP FARM VALUE</span><strong>—</strong><small>Gold / 100 Kills</small></div></article>
        <article className="stat-card"><div className="stat-icon blue"><TrendingUp size={18} /></div><div><span>MARKT-TREND</span><strong>—</strong><small>Preisänderung 24h</small></div></article>
        <article className="stat-card"><div className="stat-icon purple"><Package size={18} /></div><div><span>ITEMS IM MARKT</span><strong>—</strong><small>Wird nach API-Anbindung geladen</small></div></article>
        <article className="stat-card"><div className="stat-icon red"><Swords size={18} /></div><div><span>FARM-SPOTS</span><strong>—</strong><small>Berechnete Farm-Routen</small></div></article>
      </section>

      <section className="content-card">
        <div className="content-heading">
          <div><div className="section-kicker">MARKTÜBERSICHT</div><h2>Items & Farm-Potenzial</h2><p>Durchsuche handelbare Items und entdecke lohnende Farm-Möglichkeiten.</p></div>
          <button className="refresh-button" onClick={() => setLastUpdated("Demo · " + new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }))}><RefreshCw size={15} /> Aktualisieren</button>
        </div>
        <div className="toolbar">
          <label className="search-box"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Items oder Farm-Gebiete suchen..." /></label>
          <label className="select-box"><SlidersHorizontal size={15} /><select value={category} onChange={event => setCategory(event.target.value)}><option>All items</option><option>Trade Goods</option><option>Herbs</option><option>Ore</option><option>Elemental</option><option>Leather</option></select><ChevronDown size={14} /></label>
          <label className="select-box"><ArrowUpDown size={15} /><select value={sort} onChange={event => setSort(event.target.value)}><option>Farm value</option><option>Item name</option><option>Market price</option></select><ChevronDown size={14} /></label>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>ITEM</th><th>FARM-QUELLE</th><th>AH-PREIS</th><th>PREIS-TREND</th><th>ANGEBOT</th><th>DROP / 100 KILLS</th></tr></thead>
            <tbody>
              {items.filter(item => category === "All items" || item.type === category).map(item => (
                <tr key={item.id}>
                  <td><div className="item-cell"><span className="item-icon">{item.icon}</span><div><strong>{item.name}</strong><small>{item.type}</small></div></div></td>
                  <td className="source-cell">{item.source}</td><td className="price-cell">{item.price}</td><td className="muted">{item.trend}</td><td>{item.stock}</td><td>{item.rate}</td>
                </tr>
              ))}
              {items.filter(item => category === "All items" || item.type === category).length === 0 && <tr><td colSpan={6} className="empty-state">Keine passenden Items gefunden.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>{items.length} Demo-Items · {market} · {faction === "All" ? "Alle Fraktionen" : faction}</span><span className="demo-note">VORSCHAU · NOCH KEINE LIVE-DATEN</span></div>
      </section>

      <footer><span> MANTIK FARM TICKER</span><span>Ein Community-Projekt für WoW Forever</span><span>Marktdaten: Anbindung folgt</span></footer>
    </main>
  );
}
