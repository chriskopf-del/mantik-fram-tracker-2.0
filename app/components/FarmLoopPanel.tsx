"use client";

import { useEffect, useMemo, useState } from "react";

type MarketItem = { id:number; name:string; icon:string; marketPrice:number; soldPerDay:number; quantity:number; url:string };
type Drop = { itemId:number; drops:number; quantity:number; chance:number };
type Position = { mapId:number; cell:number; count:number; x:number; y:number };
type Mob = { npcId:number; name:string; minLevel:number; maxLevel:number; kills:number; lootable:number; opened:number; maps:Record<string,number>; positions:Position[]; drops:Drop[] };
type Payload = { available:boolean; built:number|null; mobCount:number; attribution:string; license:string; mobs:Mob[]; error?:string };

const gold = (copper:number) => (copper/10000).toLocaleString("de-DE",{maximumFractionDigits:2})+" G";

export default function FarmLoopPanel({items}:{items:MarketItem[]}) {
  const [data,setData]=useState<Payload|null>(null);
  const [query,setQuery]=useState("");
  const [level,setLevel]=useState("60");
  const [minKills,setMinKills]=useState("20");
  const [sort,setSort]=useState("gold");
  const [killsPerHour,setKillsPerHour]=useState("300");
  const [farmHoursPerDay,setFarmHoursPerDay]=useState("2");
  const [busy,setBusy]=useState(true);

  useEffect(()=>{
    let active=true;
    fetch("/api/droptables").then(r=>r.ok?r.json():Promise.reject(new Error("Drop-Daten nicht erreichbar"))).then((value:Payload)=>{if(active)setData(value);}).catch(error=>{if(active)setData({available:false,built:null,mobCount:0,attribution:"",license:"",mobs:[],error:error instanceof Error?error.message:"Unbekannter Fehler"});}).finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[]);

  const rows=useMemo(()=>{
    const playerLevel=Math.max(1,Math.min(60,Number(level)||60));
    const minimum=Math.max(0,Number(minKills)||0);
    const kph=Math.max(1,Math.min(2000,Number(killsPerHour)||300));
    const hours=Math.max(0.25,Math.min(24,Number(farmHoursPerDay)||2));
    return (data?.mobs||[]).map(mob=>{
      const pricedDrops=mob.drops.map(drop=>{
        const item=items.find(row=>row.id===drop.itemId);
        const averageQuantity=drop.drops>0?drop.quantity/drop.drops:1;
        const demand=item?.soldPerDay||0;
        const stock=item?.quantity||0;
        const marketCopper=item?.marketPrice||0;
        const expectedUnitsPer100=drop.chance*averageQuantity;
        const producedPerHour=expectedUnitsPer100*kph/100;
        const dailyProduction=producedPerHour*hours;
        const stockDays=demand>0?stock/demand:null;
        const demandFactor=demand>0?Math.min(1,(demand/hours)/Math.max(producedPerHour,0.000001)):0;
        const stockFactor=stockDays===null?0:Math.max(0,Math.min(1,(7-stockDays)/6));
        const sellablePerHour=Math.min(producedPerHour,demand/hours)*stockFactor;
        const rawGoldPerHour=marketCopper>0?producedPerHour*marketCopper*0.95:0;
        const adjustedGoldPerHour=marketCopper>0?sellablePerHour*marketCopper*0.95:0;
        return {drop,item,averageQuantity,demand,stock,stockDays,dailyProduction,producedPerHour,demandFactor,stockFactor,rawGoldPerHour,adjustedGoldPerHour};
      }).filter(row=>row.item&&row.rawGoldPerHour>0);
      const rawGoldPerHour=pricedDrops.reduce((sum,row)=>sum+row.rawGoldPerHour,0);
      const goldPerHour=pricedDrops.reduce((sum,row)=>sum+row.adjustedGoldPerHour,0);
      const goldPer100=goldPerHour*100/kph;
      const gap=mob.minLevel-playerLevel;
      const difficulty=gap>=3?"Schwer":gap>=1?"Anspruchsvoll":gap>=-5?"Passend":"Leicht";
      const confidence=mob.opened>=200?"Hoch":mob.opened>=50?"Mittel":"Niedrig";
      return {...mob,pricedDrops,rawGoldPerHour,goldPerHour,goldPer100,difficulty,confidence};
    }).filter(mob=>mob.kills>=minimum&&mob.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())&&mob.minLevel<=playerLevel+3)
      .sort((a,b)=>sort==="samples"?b.opened-a.opened:sort==="level"?a.minLevel-b.minLevel:b.goldPerHour-a.goldPerHour);
  },[data,items,level,minKills,query,sort,killsPerHour,farmHoursPerDay]);

  return <section style={{display:"grid",gap:16}}>
    <header style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
      <div><h3 style={{margin:"0 0 5px"}}>Farm Loop · Community-Daten</h3><p style={{margin:0,opacity:.72}}>Echte WoW-Forever-Beobachtungen mit NPC- und Item-IDs, Stichprobengröße und bekannten Spawnzellen.</p></div>
      <span style={{fontSize:12,padding:"6px 10px",borderRadius:20,background:"rgba(55,180,120,.12)"}}>{busy?"Lade Daten…":data?.available?data.mobCount.toLocaleString("de-DE")+" Mobs geladen":"Datenquelle nicht erreichbar"}</span>
    </header>
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      <label style={{display:"grid",gap:4,fontSize:12}}>Dein Level<input aria-label="Dein Charakterlevel" type="number" min="1" max="60" value={level} onChange={e=>setLevel(e.target.value)} style={{minWidth:100}}/></label>
      <label style={{display:"grid",gap:4,fontSize:12}}>Mindest-Kills<input aria-label="Mindestanzahl Kills" type="number" min="0" value={minKills} onChange={e=>setMinKills(e.target.value)} style={{minWidth:110}}/></label>
      <label style={{display:"grid",gap:4,fontSize:12}}>Deine Kills / Stunde<input aria-label="Kills pro Stunde" type="number" min="1" max="2000" value={killsPerHour} onChange={e=>setKillsPerHour(e.target.value)} style={{minWidth:120}}/></label>
      <label style={{display:"grid",gap:4,fontSize:12}}>Farmstunden / Tag<input aria-label="Farmstunden pro Tag" type="number" min="0.25" max="24" step="0.25" value={farmHoursPerDay} onChange={e=>setFarmHoursPerDay(e.target.value)} style={{minWidth:120}}/></label>
      <label style={{display:"grid",gap:4,fontSize:12}}>Sortierung<select value={sort} onChange={e=>setSort(e.target.value)}><option value="gold">Gold / Stunde (verkaufbar)</option><option value="samples">Größte Stichprobe</option><option value="level">Level aufsteigend</option></select></label>
      <label style={{display:"grid",gap:4,fontSize:12,flex:"1 1 180px"}}>Mob suchen<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Mobname…"/></label>
    </div>
    {!busy&&!data?.available&&<p role="alert">Die Community-Daten konnten gerade nicht geladen werden. {data?.error||""}</p>}
    {rows.slice(0,80).map((mob,index)=><article key={mob.npcId} style={{display:"grid",gridTemplateColumns:"38px minmax(0,1fr) auto",gap:12,alignItems:"start",padding:"12px 0",borderTop:"1px solid rgba(140,140,140,.2)"}}>
      <div aria-hidden="true" style={{width:36,height:36,borderRadius:8,display:"grid",placeItems:"center",background:"rgba(150,120,70,.2)",fontWeight:700}}>{index+1}</div>
      <div style={{minWidth:0}}>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><strong>{mob.name}</strong><span style={{fontSize:11,opacity:.7}}>NPC #{mob.npcId}</span><span style={{fontSize:11,padding:"3px 7px",borderRadius:12,background:"rgba(140,140,140,.15)"}}>{mob.difficulty}</span></div>
        <div style={{fontSize:12,opacity:.72,marginTop:4}}>Level {mob.minLevel}{mob.maxLevel!==mob.minLevel?"–"+mob.maxLevel:""} · {mob.kills.toLocaleString("de-DE")} Kills · {mob.opened.toLocaleString("de-DE")} geöffnete Leichen · {mob.positions.length} Spawnzellen · Datenqualität: {mob.confidence}</div>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:7,fontSize:12}}>
          <a href={"https://www.wowhead.com/classic/npc="+mob.npcId} target="_blank" rel="noreferrer">Wowhead · Mob & Loot ↗</a>
          {Object.keys(mob.maps).slice(0,3).map(mapId=><a key={mapId} href={"https://www.wowhead.com/classic/maps?data="+mapId} target="_blank" rel="noreferrer">Karte {mapId} ↗</a>)}
        </div>
        {mob.pricedDrops.length>0&&<div style={{display:"grid",gap:5,marginTop:9}}>{mob.pricedDrops.slice(0,4).map(({drop,item,averageQuantity,demand,stock,stockDays,rawGoldPerHour,adjustedGoldPerHour})=><div key={drop.itemId} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:12}}><span>{item!.name} · {drop.chance.toLocaleString("de-DE",{maximumFractionDigits:2})}% · Ø {averageQuantity.toLocaleString("de-DE",{maximumFractionDigits:2})}</span><span style={{whiteSpace:"nowrap",textAlign:"right"}}>{gold(adjustedGoldPerHour)}/h <small style={{opacity:.65}}>({gold(rawGoldPerHour)} theoretisch)</small> · {demand.toLocaleString("de-DE",{maximumFractionDigits:0})}/Tag · Bestand {stock} · {stockDays===null?"Absatz unbekannt":stockDays.toLocaleString("de-DE",{maximumFractionDigits:1})+" Tage Lager"}</span></div>)}</div>}
        {mob.positions.length>0&&<small style={{display:"block",opacity:.62,marginTop:6}}>Spawnverteilung aus Community-Messungen; Koordinatenzellen auf Karten-ID {mob.positions[0].mapId}. Noch keine exakte Kartenüberlagerung.</small>}
      </div>
      <strong style={{whiteSpace:"nowrap",fontSize:13}}>{mob.goldPerHour>0?gold(mob.goldPerHour):"—"}<small style={{display:"block",fontWeight:400,opacity:.65,textAlign:"right"}}>/ Stunde</small><small style={{display:"block",fontWeight:400,opacity:.55,textAlign:"right"}}>{mob.goldPer100>0?gold(mob.goldPer100)+"/100 Kills":""}</small></strong>
    </article>)}
    {!busy&&data?.available&&rows.length===0&&<p>Keine Mobs passen zu diesen Filtern. Senke die Mindest-Stichprobe oder erhöhe dein Level.</p>}
    <footer style={{fontSize:11,opacity:.7,borderTop:"1px solid rgba(140,140,140,.2)",paddingTop:10}}>Daten: {data?.attribution||"Forever Drop Tables contributors"} · Lizenz: CC BY-SA 4.0. Dropchance berücksichtigt auch Kills ohne Lootfenster. Gold/Stunde ist ein konservativer Schätzwert aus deinen Kills/Stunde und Farmstunden/Tag. Er wird durch geschätzte Tagesnachfrage und Lagerreichweite begrenzt; bei unbekanntem Absatz wird kein sicherer Verkaufserlös angerechnet. Preise abzüglich 5 % AH-Gebühr. Die Datenqualität richtet sich nach geöffneten Leichen (unter 50 niedrig, ab 50 mittel, ab 200 hoch). Keine garantierten Verkaufserlöse.</footer>
  </section>;
}
