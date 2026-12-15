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
  const [busy,setBusy]=useState(true);

  useEffect(()=>{
    let active=true;
    fetch("/api/droptables").then(r=>r.ok?r.json():Promise.reject(new Error("Drop-Daten nicht erreichbar"))).then((value:Payload)=>{if(active)setData(value);}).catch(error=>{if(active)setData({available:false,built:null,mobCount:0,attribution:"",license:"",mobs:[],error:error instanceof Error?error.message:"Unbekannter Fehler"});}).finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[]);

  const rows=useMemo(()=>{
    const playerLevel=Math.max(1,Math.min(60,Number(level)||60));
    const minimum=Math.max(0,Number(minKills)||0);
    return (data?.mobs||[]).map(mob=>{
      const pricedDrops=mob.drops.map(drop=>{
        const item=items.find(row=>row.id===drop.itemId);
        const averageQuantity=drop.drops>0?drop.quantity/drop.drops:1;
        const demand=item?.soldPerDay||0;
        const stock=item?.quantity||0;
        const estimatedCopper=item?.marketPrice||0;
        const expectedUnitsPer100=drop.chance*averageQuantity;
        const goldPer100=estimatedCopper>0?expectedUnitsPer100*estimatedCopper*0.95:0;
        return {drop,item,averageQuantity,demand,stock,goldPer100};
      }).filter(row=>row.item&&row.goldPer100>0);
      const goldPer100=pricedDrops.reduce((sum,row)=>sum+row.goldPer100,0);
      const gap=mob.minLevel-playerLevel;
      const difficulty=gap>=3?"Schwer":gap>=1?"Anspruchsvoll":gap>=-5?"Passend":"Leicht";
      return {...mob,pricedDrops,goldPer100,difficulty};
    }).filter(mob=>mob.kills>=minimum&&mob.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())&&mob.minLevel<=playerLevel+3)
      .sort((a,b)=>sort==="samples"?b.kills-a.kills:sort==="level"?a.minLevel-b.minLevel:b.goldPer100-a.goldPer100);
  },[data,items,level,minKills,query,sort]);

  return <section style={{display:"grid",gap:16}}>
    <header style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
      <div><h3 style={{margin:"0 0 5px"}}>Farm Loop · Community-Daten</h3><p style={{margin:0,opacity:.72}}>Echte WoW-Forever-Beobachtungen mit NPC- und Item-IDs, Stichprobengröße und bekannten Spawnzellen.</p></div>
      <span style={{fontSize:12,padding:"6px 10px",borderRadius:20,background:"rgba(55,180,120,.12)"}}>{busy?"Lade Daten…":data?.available?data.mobCount.toLocaleString("de-DE")+" Mobs geladen":"Datenquelle nicht erreichbar"}</span>
    </header>
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      <label style={{display:"grid",gap:4,fontSize:12}}>Dein Level<input aria-label="Dein Charakterlevel" type="number" min="1" max="60" value={level} onChange={e=>setLevel(e.target.value)} style={{minWidth:100}}/></label>
      <label style={{display:"grid",gap:4,fontSize:12}}>Mindest-Stichprobe<input aria-label="Mindestanzahl Kills" type="number" min="0" value={minKills} onChange={e=>setMinKills(e.target.value)} style={{minWidth:130}}/></label>
      <label style={{display:"grid",gap:4,fontSize:12}}>Sortierung<select value={sort} onChange={e=>setSort(e.target.value)}><option value="gold">Gold / 100 Kills</option><option value="samples">Meiste Messungen</option><option value="level">Level aufsteigend</option></select></label>
      <label style={{display:"grid",gap:4,fontSize:12,flex:"1 1 180px"}}>Mob suchen<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Mobname…"/></label>
    </div>
    {!busy&&!data?.available&&<p role="alert">Die Community-Daten konnten gerade nicht geladen werden. {data?.error||""}</p>}
    {rows.slice(0,80).map((mob,index)=><article key={mob.npcId} style={{display:"grid",gridTemplateColumns:"38px minmax(0,1fr) auto",gap:12,alignItems:"start",padding:"12px 0",borderTop:"1px solid rgba(140,140,140,.2)"}}>
      <div aria-hidden="true" style={{width:36,height:36,borderRadius:8,display:"grid",placeItems:"center",background:"rgba(150,120,70,.2)",fontWeight:700}}>{index+1}</div>
      <div style={{minWidth:0}}>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><strong>{mob.name}</strong><span style={{fontSize:11,opacity:.7}}>NPC #{mob.npcId}</span><span style={{fontSize:11,padding:"3px 7px",borderRadius:12,background:"rgba(140,140,140,.15)"}}>{mob.difficulty}</span></div>
        <div style={{fontSize:12,opacity:.72,marginTop:4}}>Level {mob.minLevel}{mob.maxLevel!==mob.minLevel?"–"+mob.maxLevel:""} · {mob.kills.toLocaleString("de-DE")} Kills · {mob.opened.toLocaleString("de-DE")} geöffnete Leichen · {mob.positions.length} Spawnzellen</div>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:7,fontSize:12}}>
          <a href={"https://www.wowhead.com/classic/npc="+mob.npcId} target="_blank" rel="noreferrer">Wowhead · Mob & Loot ↗</a>
          {Object.keys(mob.maps).slice(0,3).map(mapId=><a key={mapId} href={"https://www.wowhead.com/classic/maps?data="+mapId} target="_blank" rel="noreferrer">Karte {mapId} ↗</a>)}
        </div>
        {mob.pricedDrops.length>0&&<div style={{display:"grid",gap:4,marginTop:9}}>{mob.pricedDrops.slice(0,4).map(({drop,item,averageQuantity,demand,stock,goldPer100})=><div key={drop.itemId} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:12}}><span>{item!.name} · {drop.chance.toLocaleString("de-DE",{maximumFractionDigits:1})}% · Ø {averageQuantity.toLocaleString("de-DE",{maximumFractionDigits:2})}</span><span style={{whiteSpace:"nowrap",textAlign:"right"}}>{gold(goldPer100)} / 100 · {demand.toLocaleString("de-DE",{maximumFractionDigits:0})}/Tag · Bestand {stock}</span></div>)}</div>}
        {mob.positions.length>0&&<small style={{display:"block",opacity:.62,marginTop:6}}>Spawnverteilung aus Community-Messungen; Koordinatenzellen auf Karten-ID {mob.positions[0].mapId}. Noch keine exakte Kartenüberlagerung.</small>}
      </div>
      <strong style={{whiteSpace:"nowrap",fontSize:13}}>{mob.goldPer100>0?gold(mob.goldPer100):"—"}<small style={{display:"block",fontWeight:400,opacity:.65,textAlign:"right"}}>/ 100 Kills</small></strong>
    </article>)}
    {!busy&&data?.available&&rows.length===0&&<p>Keine Mobs passen zu diesen Filtern. Senke die Mindest-Stichprobe oder erhöhe dein Level.</p>}
    <footer style={{fontSize:11,opacity:.7,borderTop:"1px solid rgba(140,140,140,.2)",paddingTop:10}}>Daten: {data?.attribution||"Forever Drop Tables contributors"} · Lizenz: CC BY-SA 4.0. Dropchance berücksichtigt auch Kills ohne Lootfenster. Goldwerte sind Erwartungswerte aus aktuellen Realm-Preisen abzüglich 5 % AH-Gebühr, keine garantierten Verkaufserlöse. Nachfrage wird daneben ausgewiesen, nicht als tatsächlicher Absatz garantiert.</footer>
  </section>;
}
