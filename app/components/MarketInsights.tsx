"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Star, Bell, Plus, Trash2, TrendingUp, TrendingDown, Pickaxe, Database, ChartLine, ChevronDown, MapPin, Search } from "lucide-react";
import { farmSpots, farmAreas } from "../data/farmspots";
const FarmRouteMap = dynamic(() => import("./FarmRouteMap"), { loading: () => <div className="tool-empty">Farmkarte wird geladen…</div> });
const FarmLoopPanel = dynamic(() => import("./FarmLoopPanel"), { loading: () => <div className="tool-empty">Farm-Loop wird geladen…</div> });

type Recipe = { recipeId:number; recipeName:string; outputId:number; outputName:string; materials:{id:number;name:string;quantity:number}[]; source:string };

type Item = { id:number; name:string; nameEn?:string; icon:string; minPrice:number; marketPrice:number; change24h:number; soldPerDay:number; quantity:number; auctions?:number; url:string };
type Props = { items:Item[]; realm:string; faction:string; priceHistory:Record<number,Snapshot[]> };
type Snapshot = { at:number; price:number };
type AlertRule = { id:string; itemId:number; itemName:string; target:number; active:boolean; fired:boolean };
type Farm = { id:string; name:string; itemName:string; quantity:number; hours:number; costs:number; price:number };
type Drop = { id:string; itemName:string; chance:number; quantity:number; price:number; source:string; verified:boolean };
type FarmRun = { id:string; name:string; gold:number; minutes:number; recordedAt:number };

const read = <T,>(key:string, fallback:T):T => {
  try { const raw=localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
};
const write = (key:string,value:unknown) => {
  try { localStorage.setItem(key,JSON.stringify(value)); return true; } catch (error) {
    console.warn("Mantik Tracker: lokaler Speicher nicht verfügbar oder voll.",error);
    return false;
  }
};
const fmt = (c:number) => c>0 ? (c/10000).toLocaleString("de-DE",{maximumFractionDigits:2})+" G" : "—";
const keyFor = (realm:string,faction:string) => "mantik-tools-"+realm+"-"+faction;
const normalizeItemName = (value:string) => value
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g,"")
  .toLocaleLowerCase()
  .replace(/ß/g,"ss")
  .replace(/^(rezept|recipe)\s*:\s*/i,"")
  .replace(/[^a-z0-9]+/g,"");
const hasReliableTrend = (item:Item) => item.marketPrice>=1000 && item.minPrice>0 && item.quantity>0 && Number.isFinite(item.change24h) && Math.abs(item.change24h)<=500;
const offerCount = (item:Item) => Number.isFinite(item.auctions) ? Number(item.auctions) : 0;
const isLiquidMarketCandidate = (item:Item) => hasReliableTrend(item) && item.marketPrice>=10000 && offerCount(item)>=3 && item.soldPerDay>=1 && Math.abs(item.change24h)<=100;
const matchesItemName = (item:Item, name:string) => {
  const target=normalizeItemName(name);
  return !!target && (normalizeItemName(item.name)===target || normalizeItemName(item.nameEn||"")===target);
};

export default function MarketInsights({items,realm,faction,priceHistory}:Props) {
  const storageKey=keyFor(realm,faction);
  const [tab,setTab]=useState("history");
  const [farmSearch,setFarmSearch]=useState("");
  const [farmLevel,setFarmLevel]=useState("all");
  const [farmKind,setFarmKind]=useState("all");
  const [farmProfession,setFarmProfession]=useState("all");
  const [farmAreaFilter,setFarmAreaFilter]=useState("");
  const [mapContinent,setMapContinent]=useState("Kalimdor");
  const [mapZone,setMapZone]=useState("Azshara");
  const [mapResourceFilter,setMapResourceFilter]=useState("all");
  const [mapRouteIds,setMapRouteIds]=useState<string[]>([]);
  const [expandedSpots,setExpandedSpots]=useState<string[]>([]);
  const toggleExpandedSpot=(id:string)=>setExpandedSpots(old=>old.includes(id)?old.filter(value=>value!==id):[...old,id]);
  const isSpotExpanded=(id:string)=>expandedSpots.includes(id);
  const [farmFavorites,setFarmFavorites]=useState<string[]>([]);
  const [farmKillsPerHour,setFarmKillsPerHour]=useState("100");
  const [farmRunName,setFarmRunName]=useState("");
  const [farmRunGold,setFarmRunGold]=useState("");
  const [farmRunMinutes,setFarmRunMinutes]=useState("60");
  const [farmRuns,setFarmRuns]=useState<FarmRun[]>([]);
  const [assistantMinutes,setAssistantMinutes]=useState("30");
  const [everlootData,setEverlootData]=useState<{available:boolean;dataAsOf:string|null;loadedRates:number;totalRates:number;rates:{sourceNpcId:number;itemId:number;kills:number;drops:number;rate:number;rateLow?:number;rateHigh?:number;reporters:number;tier:string;sourceName:string;sourceNameTier?:string}[];attribution?:{credit?:string;licence?:string}|null}|null>(null);
  const [assistantBudget,setAssistantBudget]=useState("1000");
  const [assistantLevel,setAssistantLevel]=useState("60");
  const [assistantProfession,setAssistantProfession]=useState("none");
  const [assistantGoal,setAssistantGoal]=useState("balanced");
  const [assistantProfileKey,setAssistantProfileKey]=useState<string|null>(null);
  const [hydratedKey,setHydratedKey]=useState<string|null>(null);
  const [favorites,setFavorites]=useState<number[]>([]);
  const [alerts,setAlerts]=useState<AlertRule[]>([]);
  const [farms,setFarms]=useState<Farm[]>([]);
  const [drops,setDrops]=useState<Drop[]>([]);
  const [selectedId,setSelectedId]=useState<number>(0);
  const [alertItem,setAlertItem]=useState("");
  const [alertPrice,setAlertPrice]=useState("");
  const [farmName,setFarmName]=useState("");
  const [farmItem,setFarmItem]=useState("");
  const [farmQty,setFarmQty]=useState("100");
  const [farmHours,setFarmHours]=useState("1");
  const [farmCosts,setFarmCosts]=useState("0");
  const [dropName,setDropName]=useState("");
  const [dropChance,setDropChance]=useState("1");
  const [dropQty,setDropQty]=useState("1");
  const [dropPrice,setDropPrice]=useState("");
  const [dropSource,setDropSource]=useState("");
  const [recipes,setRecipes]=useState<Recipe[]>([]);
  const [craftOutputId,setCraftOutputId]=useState("");
  const [craftBatch,setCraftBatch]=useState("1");
  const [craftOutputPrice,setCraftOutputPrice]=useState("");
  const [auctionFeePercent,setAuctionFeePercent]=useState("5");
  const [craftMaterials,setCraftMaterials]=useState<{id:string;name:string;quantity:string}[]>([{id:"",name:"",quantity:"1"}]);
  const [craftHydratedKey,setCraftHydratedKey]=useState<string|null>(null);

  useEffect(()=>{
    if(tab!=="assistant"&&tab!=="crafting") return;
    let active=true;
    import("../data/recipes.json").then(module=>{
      if(active) setRecipes(module.default as Recipe[]);
    }).catch(error=>console.error("Mantik Tracker: Rezeptdaten konnten nicht geladen werden.",error));
    return ()=>{active=false;};
  },[tab]);

  useEffect(()=>{
    let active=true;
    fetch("/api/everloot").then(response=>response.ok?response.json():Promise.reject(new Error("Everloot nicht erreichbar"))).then(data=>{if(active)setEverlootData(data);}).catch(()=>{if(active)setEverlootData({available:false,dataAsOf:null,loadedRates:0,totalRates:0,rates:[]});});
    return ()=>{active=false;};
  },[]);

  useEffect(()=>{
    const saved=read<{outputId:string;batch:string;outputPrice:string;materials:{id:string;name:string;quantity:string}[]}>(storageKey+":crafting",{outputId:"",batch:"1",outputPrice:"",materials:[{id:"",name:"",quantity:"1"}]});
    setCraftOutputId(saved.outputId||"");
    setCraftBatch(saved.batch||"1");
    setCraftOutputPrice(saved.outputPrice||"");
    setCraftMaterials(Array.isArray(saved.materials)&&saved.materials.length?saved.materials:[{id:"",name:"",quantity:"1"}]);
    setCraftHydratedKey(storageKey);
  },[storageKey]);

  useEffect(()=>{
    if(craftHydratedKey!==storageKey)return;
    write(storageKey+":crafting",{outputId:craftOutputId,batch:craftBatch,outputPrice:craftOutputPrice,materials:craftMaterials});
  },[storageKey,craftHydratedKey,craftOutputId,craftBatch,craftOutputPrice,craftMaterials]);

  useEffect(()=>{
    setFavorites(read(storageKey+":favorites",[]));
    setAlerts(read(storageKey+":alerts",[]));
    setFarms(read(storageKey+":farms",[]));
    setDrops(read(storageKey+":drops",[]));
    setFarmFavorites(read(storageKey+":farm-favorites",[]));
    setMapRouteIds(read(storageKey+":farm-route",[]));
    setHydratedKey(storageKey);
  },[storageKey]);

  useEffect(()=>{ if(hydratedKey===storageKey) write(storageKey+":farm-runs",farmRuns); },[farmRuns,storageKey,hydratedKey]);
  useEffect(()=>{ if(hydratedKey===storageKey) write(storageKey+":favorites",favorites); },[favorites,storageKey,hydratedKey]);
  useEffect(()=>{ if(hydratedKey===storageKey) write(storageKey+":alerts",alerts); },[alerts,storageKey,hydratedKey]);
  useEffect(()=>{ if(hydratedKey===storageKey) write(storageKey+":farms",farms); },[farms,storageKey,hydratedKey]);
  useEffect(()=>{ if(hydratedKey===storageKey) write(storageKey+":drops",drops); },[drops,storageKey,hydratedKey]);
  useEffect(()=>{ if(hydratedKey===storageKey) write(storageKey+":farm-favorites",farmFavorites); },[farmFavorites,storageKey,hydratedKey]);
  useEffect(()=>{ if(hydratedKey===storageKey) write(storageKey+":farm-route",mapRouteIds); },[mapRouteIds,storageKey,hydratedKey]);

  useEffect(()=>{
    if(!items.length) return;
    setAlerts(old=>old.map(a=>{
      const current=items.find(i=>i.id===a.itemId);
      if(!current || !a.active || a.fired || current.marketPrice<=0 || current.marketPrice>a.target) return a;
      return {...a,fired:true};
    }));
  },[items]);

  // Build one normalized-name index per market payload. Farm/drop calculations
  // previously scanned the entire AH item list for every individual drop.
  const marketItemIndex = useMemo(() => {
    const index = new Map<string, Item>();
    for (const item of items) {
      if (item.marketPrice <= 0) continue;
      const keys = [normalizeItemName(item.name), normalizeItemName(item.nameEn || "")].filter(Boolean);
      for (const key of keys) if (!index.has(key)) index.set(key, item);
    }
    return index;
  }, [items]);
  const findMarketItem = (name: string) => marketItemIndex.get(normalizeItemName(name));

  const selected=items.find(i=>i.id===selectedId)||items[0];
  const points=selected ? priceHistory[selected.id]||[] : [];
  const min=points.length?Math.min(...points.map(p=>p.price)):0;
  const max=points.length?Math.max(...points.map(p=>p.price)):0;
  const movers=[...items].filter(i=>hasReliableTrend(i)&&i.change24h!==0).sort((a,b)=>b.change24h-a.change24h);
  const rising=movers.slice(0,8),falling=[...movers].sort((a,b)=>a.change24h-b.change24h).slice(0,8);
  const favoriteItems=items.filter(i=>favorites.includes(i.id));
  const feeRate=Math.max(0,Math.min(100,Number(auctionFeePercent)||0))/100;
  const opportunityNow=Date.now();
  const opportunityEligibleItems=items.filter(item=>item.marketPrice>=10000&&item.minPrice>0&&offerCount(item)>=3&&item.soldPerDay>=1);
  const opportunityHistoryStats=opportunityEligibleItems.map(item=>{
    const samples=(priceHistory[item.id]||[]).filter(point=>point.at>=opportunityNow-7*24*60*60*1000&&point.price>0).sort((a,b)=>a.at-b.at);
    return {samples:samples.length,span:samples.length>1?samples[samples.length-1].at-samples[0].at:0};
  });
  const opportunityItemsWithHistory=opportunityHistoryStats.filter(row=>row.samples>0).length;
  const opportunityHistoryReady=opportunityHistoryStats.filter(row=>row.samples>=4&&row.span>=3*24*60*60*1000).length;
  const opportunityBestSpan=opportunityHistoryStats.reduce((best,row)=>Math.max(best,row.span),0);
  const opportunityProgress=Math.min(100,Math.round(opportunityBestSpan/(3*24*60*60*1000)*100));
  const marketOpportunityRows=items.flatMap(item=>{
    const samples=(priceHistory[item.id]||[]).filter(point=>point.at>=opportunityNow-7*24*60*60*1000&&point.price>0).sort((a,b)=>a.at-b.at);
    if(item.marketPrice<10000||item.minPrice<=0||offerCount(item)<3||item.soldPerDay<1||samples.length<4||samples[samples.length-1].at-samples[0].at<3*24*60*60*1000)return [];
    const sorted=samples.map(point=>point.price).sort((a,b)=>a-b);
    const mid=Math.floor(sorted.length/2);
    const reference=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
    if(reference<=0)return [];
    const discount=(reference-item.marketPrice)/reference*100;
    const netResale=reference*(1-feeRate);
    const flipMargin=(netResale-item.minPrice)/item.minPrice*100;
    const deviations=sorted.map(price=>Math.abs(price-reference)).sort((a,b)=>a-b);
    const madMid=Math.floor(deviations.length/2);
    const volatility=(deviations.length%2?deviations[madMid]:(deviations[madMid-1]+deviations[madMid])/2)/reference*100;
    const recentCutoff=opportunityNow-24*60*60*1000;
    const recent=samples.filter(point=>point.at>=recentCutoff);
    const prior=samples.filter(point=>point.at<recentCutoff);
    const recentMedian=recent.length?recent.map(point=>point.price).sort((a,b)=>a-b)[Math.floor(recent.length/2)]:item.marketPrice;
    const priorMedian=prior.length?prior.map(point=>point.price).sort((a,b)=>a-b)[Math.floor(prior.length/2)]:reference;
    const recentChange=prior.length&&priorMedian>0?(recentMedian-priorMedian)/priorMedian*100:0;
    if(discount<15||flipMargin<15||volatility>35||recentChange<-25)return [];
    const liquidityScore=Math.min(100,Math.round(Math.log10(1+item.soldPerDay)*35+Math.min(offerCount(item),30)*1.5));
    const riskScore=Math.min(100,Math.round(volatility*1.5+Math.max(0,-recentChange)*1.2));
    const opportunityScore=Math.max(0,Math.round(flipMargin*0.55+discount*0.25+liquidityScore*0.2-riskScore*0.25));
    return [{item,reference,discount,flipMargin,netResale,samples:samples.length,volatility,recentChange,liquidityScore,riskScore,opportunityScore,offers:offerCount(item)}];
  }).sort((a,b)=>b.opportunityScore-a.opportunityScore).slice(0,20);
  const marketOpportunities=marketOpportunityRows;
  const toggleFarmFavorite=(id:string)=>setFarmFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const visibleFarmSpots=farmSpots.filter(spot=>{
    const q=farmSearch.toLowerCase();
    const matchesText=!q||spot.zone.toLowerCase().includes(q)||spot.mobs.some(m=>m.name.toLowerCase().includes(q)||m.drops.some(d=>d.item.toLowerCase().includes(q)));
    const band=farmLevel==="all"?null:farmLevel.split("-").map(Number);
    const matchesLevel=farmLevel==="all"||(farmLevel==="professions"?(spot.kind==="gather"||spot.kind==="skin"):farmLevel==="300"?spot.minLevel===300:!!band&&spot.minLevel<=band[1]&&spot.maxLevel>=band[0]);
    const matchesKind=farmKind==="all"||spot.kind===farmKind;
    const matchesProfession=farmProfession==="all"||(farmProfession==="Herbalism"&&spot.profession==="Herbalism")||(farmProfession==="Skinning"&&spot.profession==="Skinning")||(farmProfession==="Mining"&&spot.profession==="Mining");
    const matchesArea=!farmAreaFilter||(farmAreaFilter==="__favorites__"?farmFavorites.includes(spot.id):spot.zone===farmAreaFilter||(spot.zones||[]).includes(farmAreaFilter));
    return matchesText&&matchesLevel&&matchesKind&&matchesProfession&&matchesArea;
  });

  const farmKills = Number(farmKillsPerHour);
  const normalizeSourceName=(value:string)=>normalizeItemName(value);
  const farmPotential = farmSpots.filter(spot=>spot.kind==="mob").flatMap(spot=>spot.mobs.map(mob=>{
    const pricedDrops=mob.drops.map(drop=>{
      const live=findMarketItem(drop.item);
      const measured=live&&everlootData?.available?everlootData.rates.find(rate=>
        rate.sourceNpcId>0&&rate.itemId===live.id&&typeof rate.sourceName==="string"&&rate.sourceName.length>0&&Number.isFinite(rate.rate)&&normalizeSourceName(rate.sourceName)===normalizeSourceName(mob.name)
      ):undefined;
      const chance=measured?measured.rate*100:drop.chance;
      return { ...drop, chance, estimatedChance:drop.chance, measured:!!measured, measuredWindows:measured?.kills||0, measuredDrops:measured?.drops||0, reporters:measured?.reporters||0, tier:measured?.tier||"", price:live?.marketPrice||0, itemId:live?.id||0, url:live?.url||"", icon:live?.icon||"" };
    }).filter(drop=>drop.price>0);
    const expectedPerWindow=pricedDrops.reduce((sum,drop)=>sum+(drop.price*0.95*(drop.quantity||1)*drop.chance/100),0);
    const measuredCount=pricedDrops.filter(drop=>drop.measured).length;
    const evidence=measuredCount===pricedDrops.length&&measuredCount>0?"Everloot-Messdaten":measuredCount>0?"Everloot + Umbral":"Umbral-Schätzung";
    return { id:spot.id+"-"+mob.name, zone:spot.zone, mob:mob.name, minLevel:spot.minLevel, maxLevel:spot.maxLevel, kind:spot.kind, profession:spot.profession, expectedPerKill:expectedPerWindow, expectedPerWindow, goldPerHour:expectedPerWindow*farmKills, pricedDrops, totalDrops:mob.drops.length, measuredCount, evidence };
  })).filter(row=>row.expectedPerKill>0).sort((a,b)=>b.goldPerHour-a.goldPerHour);
  const farmResourcePotential=farmSpots.filter(spot=>spot.kind!=="mob").flatMap(spot=>spot.mobs.map(mob=>{
    const drops=mob.drops.map(drop=>{
      const live=findMarketItem(drop.item);
      return {...drop,price:live?.marketPrice||0};
    }).filter(drop=>drop.price>0);
    const valuePerNode=drops.reduce((sum,drop)=>sum+drop.price*0.95*(drop.quantity||1)*drop.chance/100,0);
    return {id:spot.id+"-"+mob.name,zone:spot.zone,mob:mob.name,kind:spot.kind,profession:spot.profession,skill:spot.skill,spawnPoints:spot.spawnPoints,zones:spot.zones||[],valuePerNode,drops};
  })).filter(row=>row.valuePerNode>0).sort((a,b)=>b.valuePerNode-a.valuePerNode);
  const mobFarmSpots = farmSpots.filter(spot=>spot.kind==="mob");
  const mapZones=farmAreas.filter(area=>area.type==="zone"&&area.continent===mapContinent);
  const mapZoneSpots=farmSpots.filter(spot=>spot.zone===mapZone||(spot.zones||[]).includes(mapZone));
  const mapRouteSpots=mapRouteIds.map(id=>farmSpots.find(spot=>spot.id===id)).filter((spot):spot is (typeof farmSpots)[number]=>Boolean(spot));
  const mapRouteAnalysis=mapRouteSpots.map(spot=>{
    const mobs=spot.mobs.map(mob=>{
      const drops=mob.drops.map(drop=>({drop,item:findMarketItem(drop.item)}));
      const valuePerKill=drops.reduce((sum,row)=>sum+(row.item?.marketPrice||0)*(row.drop.quantity||1)*row.drop.chance/100,0);
      return {mob,drops,valuePerKill};
    });
    const pricedMobs=mobs.filter(row=>row.valuePerKill>0);
    const avgValuePerKill=pricedMobs.length?pricedMobs.reduce((sum,row)=>sum+row.valuePerKill,0)/pricedMobs.length:0;
    const bestDrops=mobs.flatMap(row=>row.drops.filter(entry=>entry.item).map(entry=>({name:entry.drop.item,price:entry.item!.marketPrice,chance:entry.drop.chance,mob:row.mob.name}))).sort((a,b)=>b.price*a.chance-a.price*b.chance).slice(0,3);
    return {spot,mobs,pricedMobCount:pricedMobs.length,avgValuePerKill,valuePer100Kills:avgValuePerKill*100,bestDrops};
  });
  const mapZoneDrops=mapZoneSpots.flatMap(spot=>spot.mobs.flatMap(mob=>mob.drops.map(drop=>({drop,mob,spot,item:findMarketItem(drop.item)}))));
  const mapContinentSpots=farmSpots.filter(spot=>spot.continent===mapContinent||spot.continent.includes(mapContinent));
  const mapContinentMarkers=mapContinentSpots.flatMap(spot=>(spot.zones?.length?spot.zones:[spot.zone]).filter(zone=>farmAreas.some(area=>area.name===zone&&area.continent===mapContinent)).map(zone=>({spot,zone})));
  const mapResourceRows=mapZoneSpots.flatMap(spot=>spot.mobs.flatMap(mob=>mob.drops.map(drop=>({spot,mob,drop,item:findMarketItem(drop.item)})))).filter(row=>mapResourceFilter==="all"||(mapResourceFilter==="herbs"&&/herb|lotus|foil|moss|leaf|bloom|root|kingsblood|bruiseweed|sungrass|dreamfoil/i.test(row.drop.item))||(mapResourceFilter==="ore"&&/ore|stone|bar|crystal|gem|thorium|mithril|iron|copper|tin|silver|gold/i.test(row.drop.item))||(mapResourceFilter==="loot"&&!/herb|lotus|foil|moss|leaf|bloom|root|kingsblood|bruiseweed|sungrass|dreamfoil|ore|stone|bar|crystal|gem|thorium|mithril|iron|copper|tin|silver|gold/i.test(row.drop.item)));

  const allMobDrops = mobFarmSpots.flatMap(spot=>spot.mobs.flatMap(mob=>mob.drops.map(drop=>({ ...drop, zone:spot.zone, mob:mob.name, source:spot.sourceLabel }))));
  const pricedDropNames = new Set(allMobDrops.filter(drop=>Boolean(findMarketItem(drop.item))).map(drop=>drop.item));
  const farmDropCoverage = pricedDropNames.size;
  const farmDropTotal = new Set(allMobDrops.map(drop=>drop.item)).size;
  const unmatchedFarmDrops = allMobDrops.filter(drop=>!Boolean(findMarketItem(drop.item))).map(drop=>drop.item).filter((name,index,all)=>all.indexOf(name)===index).sort((a,b)=>a.localeCompare(b,"en"));
  const farmDropCoveragePercent = farmDropTotal ? Math.round(farmDropCoverage/farmDropTotal*100) : 0;

  const recipeItems=items.filter(i=>/^(rezept|recipe)\s*:/i.test(i.name.trim()));
  const craftOutput=items.find(i=>i.id===Number(craftOutputId));
  const selectedRecipe=recipes.find(r=>r.outputId===Number(craftOutputId));
  const findCraftItem=(id:number,name:string)=>items.find(i=>i.id===id)||findMarketItem(name);
  const selectCraftOutput=(id:string)=>{setCraftOutputId(id);setCraftOutputPrice("");const recipe=recipes.find(r=>r.outputId===Number(id));setCraftMaterials(recipe?recipe.materials.map(m=>({id:String(findCraftItem(m.id,m.name)?.id||""),name:m.name,quantity:String(m.quantity)})):[{id:"",name:"",quantity:"1"}]);};
  const craftCount=Math.max(1,Number(craftBatch)||1);
  const craftMaterialRows=craftMaterials.map(row=>{
    const item=items.find(i=>i.id===Number(row.id))||findMarketItem(row.name);
    const quantity=Math.max(0,Number(row.quantity)||0);
    return {item,quantity,cost:(item?.marketPrice||0)*quantity};
  });
  const craftMaterialsCost=craftMaterialRows.reduce((sum,row)=>sum+row.cost,0)*craftCount;
  const craftOutputMarketPrice=craftOutput?.marketPrice||((Number(craftOutputPrice)||0)*10000);
  const craftGross=craftOutputMarketPrice*craftCount;
  const craftAuctionFee=craftGross*feeRate;
  const craftNet=craftGross-craftAuctionFee-craftMaterialsCost;
  const craftReady=!!craftOutputId&&craftOutputMarketPrice>0&&craftMaterialRows.length>0&&craftMaterialRows.every(row=>!!row.item&&row.quantity>0);
  const assistantTime=Math.max(5,Math.min(600,Number(assistantMinutes)||30));
  const assistantKills=Math.max(1,Math.min(2000,Number(farmKillsPerHour)||100));
  const assistantGold=Math.max(0,Number(assistantBudget)||0)*10000;
  const assistantCrafts=recipes.map(recipe=>{
    const output=items.find(item=>item.id===recipe.outputId);
    if(!output||output.marketPrice<=0)return null;
    const materials=recipe.materials.map(material=>({material,item:items.find(item=>item.id===material.id)||findMarketItem(material.name)}));
    if(!materials.length||materials.some(row=>!row.item||row.item.marketPrice<=0))return null;
    const cost=materials.reduce((sum,row)=>sum+row.item!.marketPrice*row.material.quantity,0);
    const auctionFee=output.marketPrice*feeRate;
    const profit=output.marketPrice-auctionFee-cost;
    if(profit<=0||cost>assistantGold)return null;
    return {recipe,output,cost,profit,margin:profit/output.marketPrice*100,auctionFee};
  }).filter((row):row is NonNullable<typeof row>=>!!row).sort((a,b)=>b.profit-a.profit).slice(0,5);
  const playerLevel=Math.max(1,Math.min(60,Number(assistantLevel)||60));
  const assistantFarm=farmPotential.filter(row=>row.goldPerHour>0&&row.minLevel<=playerLevel&&row.maxLevel>=Math.max(1,playerLevel-10)).slice(0,5);
  const assistantEverlootFarm=farmPotential.filter(row=>row.goldPerHour>0&&row.minLevel<=playerLevel&&row.maxLevel>=Math.max(1,playerLevel-10)&&row.measuredCount>0).sort((a,b)=>b.measuredCount-a.measuredCount||b.goldPerHour-a.goldPerHour).slice(0,5);
  const assistantMeasuredDropCount=assistantEverlootFarm.reduce((sum,row)=>sum+row.measuredCount,0);
  const farmPlanValue=assistantFarm[0]?assistantFarm[0].goldPerHour*assistantTime/60:0;
  const craftPlan=assistantCrafts[0]||null;
  const coachChoices=[...(assistantFarm[0]?[{kind:"farm",label:"Farmrunde",value:farmPlanValue,detail:assistantFarm[0].mob+" · "+assistantFarm[0].zone}]:[]),...(craftPlan?[{kind:"craft",label:"Herstellen",value:craftPlan.profit,detail:craftPlan.output.name+" · 1 Herstellung"}]:[])].sort((a,b)=>b.value-a.value);
  const coachBest=coachChoices[0]||null;
  const assistantMarket=items.flatMap(item=>{
    if(!isLiquidMarketCandidate(item)||item.change24h>-2||item.change24h<-25)return [];
    const samples=(priceHistory[item.id]||[]).filter(point=>point.at>=Date.now()-3*24*60*60*1000&&point.price>0);
    if(samples.length<4)return [];
    const sorted=samples.map(point=>point.price).sort((a,b)=>a-b);
    const median=sorted[Math.floor(sorted.length/2)];
    const discount=median>0?(median-item.marketPrice)/median*100:0;
    const spread=median>0?(Math.max(...sorted)-Math.min(...sorted))/median*100:100;
    if(discount<5||spread>45)return [];
    const score=Math.round(discount*2+Math.min(item.soldPerDay,20)*1.5+Math.min(offerCount(item),20)-spread*0.25);
    return [{item,median,discount,spread,score,samples:samples.length}];
  }).sort((a,b)=>b.score-a.score).slice(0,5);
  const addCraftMaterial=()=>setCraftMaterials(old=>[...old,{id:"",name:"",quantity:"1"}]);
  const addAlert=()=>{
    const item=items.find(i=>i.id===Number(alertItem));
    const target=Number(alertPrice)*10000;
    if(!item||!Number.isFinite(target)||target<=0)return;
    setAlerts(old=>[...old,{id:crypto.randomUUID(),itemId:item.id,itemName:item.name,target,active:true,fired:false}]);
    setAlertPrice("");
  };
  const addFarm=()=>{
    const q=Number(farmQty),h=Number(farmHours),cost=Number(farmCosts);
    if(!farmName.trim()||!farmItem.trim()||q<=0||h<=0||cost<0)return;
    const matched=findMarketItem(farmItem);
    setFarms(old=>[...old,{id:crypto.randomUUID(),name:farmName.trim(),itemName:farmItem.trim(),quantity:q,hours:h,costs:cost*10000,price:matched?.marketPrice||0}]);
    setFarmName("");setFarmItem("");setFarmQty("100");setFarmHours("1");setFarmCosts("0");
  };
  const addDrop=()=>{
    const chance=Number(dropChance),qty=Number(dropQty),price=Number(dropPrice)*10000;
    if(!dropName.trim()||!dropSource.trim()||chance<=0||chance>100||qty<=0||price<0)return;
    setDrops(old=>[...old,{id:crypto.randomUUID(),itemName:dropName.trim(),chance,quantity:qty,price,source:dropSource.trim(),verified:false}]);
    setDropName("");setDropSource("");setDropPrice("");
  };
  const addFarmRun=()=>{const gold=Number(farmRunGold)*10000;const minutes=Number(farmRunMinutes);if(!farmRunName.trim()||!Number.isFinite(gold)||gold<=0||!Number.isFinite(minutes)||minutes<=0)return;setFarmRuns(old=>[{id:crypto.randomUUID(),name:farmRunName.trim(),gold,minutes,recordedAt:Date.now()},...old].slice(0,100));setFarmRunName("");setFarmRunGold("");setFarmRunMinutes("60");};
  const measuredFarmRanking=farmRuns.map(run=>({...run,goldPerHour:run.gold/run.minutes*60})).sort((a,b)=>b.goldPerHour-a.goldPerHour);
  const toggleFavorite=(id:number)=>setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const tabs=[["assistant","Gold-Assistent"],["history","Preisentwicklung"],["movers","Marktbewegung"],["opportunities","Marktchancen"],["crafting","Crafting-Rechner"],["watch","Favoriten & Alarme"],["farmmap","Farmkarte"],["farmloop","Farm Loop"],["farmdb","Farmspot-Datenbank"],["potential","Farm Ranking"],["farms","Farmspot-Rechner"],["drops","Drop-Datenbank"]] as const;

  return <details className="tools-card">
    <summary className="tools-summary">
      <div><div className="section-kicker">MARKTANALYSE & FARMING</div><strong>Deine Werkzeuge</strong><small>Preisentwicklung, Marktbewegung, Favoriten, Farmspots & Drops</small></div>
      <ChevronDown className="tools-chevron" size={18}/>
    </summary>
    <div className="tools-inner">
    <nav className="tools-tabs">{tabs.map(([id,label])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}</button>)}</nav>

    {tab==="assistant"&&<div className="tool-content">
      <div className="farmdb-intro"><div><h3><Star size={17}/> Dein Gold-Assistent</h3><p>Konkrete Möglichkeiten aus den aktuell geladenen Marktpreisen, Rezeptdaten und Farmspot-Schätzungen. Die Empfehlungen wechseln mit Realm und Fraktion.</p></div></div>
      <div className="farmdb-filters">
        <label>Verfügbares Gold<input type="number" min="0" step="50" value={assistantBudget} onChange={e=>setAssistantBudget(e.target.value)}/></label>
        <label>Geschätzte Kills pro Stunde<input type="number" min="1" max="2000" step="10" value={farmKillsPerHour} onChange={e=>setFarmKillsPerHour(e.target.value)}/></label>
        <span>Aktiv: {realm.toUpperCase()} · {faction==="all"?"Alle Fraktionen":faction==="alliance"?"Allianz":faction==="horde"?"Horde":"Neutral"}</span>
      </div>
      <div className="assistant-everloot-status">
        <strong>Everloot-Dropdaten</strong>
        {everlootData?.available?<span>{everlootData.loadedRates.toLocaleString("de-DE")} beobachtete Drop-Raten geladen · Datenstand {everlootData.dataAsOf?new Date(everlootData.dataAsOf).toLocaleString("de-DE"):"unbekannt"}</span>:<span>Externe Dropdaten aktuell nicht erreichbar oder noch nicht verfügbar. Die Farmempfehlungen verwenden weiterhin die vorhandenen Mantik-Farmdaten.</span>}
        <small>Everloot-Raten werden nur bei exakt passendem NPC-Namen und Item-ID genutzt. Die Stichprobe zählt Lootfenster, nicht Kills. Nicht zuordenbare Drops bleiben Umbral-Schätzungen. Quelle: <a href="https://everloot.app" target="_blank" rel="noreferrer">Everloot</a>.</small>
      </div>
      <div className="assistant-duration-picker">
        <strong>Wie lange möchtest du farmen?</strong>
        <div>{[["30","30 Min."],["60","1 Stunde"],["120","2 Stunden"],["600","10 Stunden"]].map(([value,label])=><button type="button" key={value} className={assistantMinutes===value?"active":""} onClick={()=>setAssistantMinutes(value)}>{label}</button>)}</div>
      </div>
      <div className="history-summary">
        <div><small>ZEITFENSTER</small><strong>{assistantTime} Min.</strong></div>
        <div><small>BUDGET</small><strong>{Number(assistantBudget||0).toLocaleString("de-DE")} G</strong></div>
        <div><small>RENTABLE REZEPTE</small><strong>{assistantCrafts.length}</strong></div>
        <div><small>BEWERTBARE FARMS</small><strong>{assistantFarm.length}</strong></div>
      </div>
      <div className="assistant-duration-results">
        <article className="assistant-duration-card assistant-duration-card-selected">
          <small>DEIN GEWÄHLTES ZEITFENSTER</small>
          <h3>{assistantTime===30?"30 Minuten":assistantTime===60?"1 Stunde":assistantTime===120?"2 Stunden":assistantTime===600?"10 Stunden":assistantTime+" Minuten"}</h3>
          {assistantFarm[0]?<>
            <strong className="assistant-duration-value">{fmt(assistantFarm[0].goldPerHour*assistantTime/60)}</strong>
            <span className="tool-note">Geschätzter Warenwert nach 5 % Auktionshausgebühr für {assistantTime} Minuten</span>
            <b>{assistantFarm[0].mob} · {assistantFarm[0].zone}</b>
            <small className="assistant-icons">{assistantFarm[0].pricedDrops.slice(0,4).map(drop=><span className="assistant-icon-item" key={drop.item}>{drop.icon&&<img src={"https://wow.zamimg.com/images/wow/icons/medium/"+drop.icon+".jpg"} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>}{drop.item} · {fmt(drop.price)}</span>)}</small>
          </>:<p className="tool-note">Keine bewertbaren Farm-Drops für dein Level.</p>}
        </article>
      </div>
      <section className="assistant-farm-comparison">
        <div className="assistant-farm-comparison-heading">
          <div><h3>Die fünf besten Farm-Kandidaten</h3><p>Sortiert nach geschätztem Warenwert nach 5 % Auktionshausgebühr pro Stunde – mit deiner angenommenen Killrate.</p></div>
          <small>{assistantFarm.length} von {farmPotential.filter(row=>row.goldPerHour>0&&row.minLevel<=playerLevel&&row.maxLevel>=Math.max(1,playerLevel-10)).length} bewertbaren Kandidaten</small>
        </div>
        {assistantFarm.length?assistantFarm.map((farm,index)=><article className="assistant-farm-candidate" key={farm.id}>
          <div className="assistant-farm-candidate-rank">#{index+1}</div>
          <div className="assistant-farm-candidate-main">
            <strong>{farm.mob}</strong>
            <span>{farm.zone} · Level {farm.minLevel}–{farm.maxLevel} · {farm.evidence}</span>
            <div className="assistant-farm-candidate-drops">{farm.pricedDrops.slice(0,4).map(drop=><span key={drop.item}>{drop.item}: {drop.chance.toLocaleString("de-DE",{maximumFractionDigits:1})}% · {fmt(drop.price)}{drop.measured?" · gemessen":" · Schätzung"}</span>)}</div>
          </div>
          <div className="assistant-farm-candidate-value"><strong>{fmt(farm.goldPerHour)}</strong><small>G / Std.</small></div>
        </article>):<p className="tool-note">Für dieses Level wurden keine Farm-Kandidaten mit aktuellen Marktpreisen gefunden.</p>}
        <p className="tool-note">Wichtig: Die Killrate ({assistantKills}/Std.) wird für jeden Mob gleich angenommen. Die Liste vergleicht nur die in unserer Datenbank hinterlegten Kandidaten. Der rechnerische Dropwert zieht pauschal 5 % Auktionshausgebühr ab. Dropchancen sind Umbral-Schätzungen; Laufwege, Respawns, Konkurrenz, Verkaufswahrscheinlichkeit und tatsächliche Verkaufserlöse sind nicht berücksichtigt.</p>
      </section>
      <section className="assistant-farm-comparison">
        <div className="assistant-farm-comparison-heading"><div><h3>Sammeln & Kürschnern</h3><p>Separat ausgewiesen: Wert je erfolgreichem Knoten bzw. je Kürschnervorgang – nicht pro Stunde.</p></div></div>
        {farmResourcePotential.length?farmResourcePotential.map((row,index)=><article className="assistant-farm-candidate" key={row.id}>
          <div className="assistant-farm-candidate-rank">#{index+1}</div>
          <div className="assistant-farm-candidate-main"><strong>{row.mob}</strong><span>{row.profession||"Ressource"} · {row.zones.length?row.zones.join(", "):row.zone}{row.skill?" · Skill "+row.skill:""}{row.spawnPoints?" · "+row.spawnPoints.toLocaleString("de-DE")+" Spawnpunkte":""}</span><div className="assistant-farm-candidate-drops">{row.drops.slice(0,3).map(drop=><span key={drop.item}>{drop.item}: {drop.chance.toLocaleString("de-DE",{maximumFractionDigits:1})}% · {fmt(drop.price)}</span>)}</div></div>
          <div className="assistant-farm-candidate-value"><strong>{fmt(row.valuePerNode)}</strong><small>je Knoten / Skin</small></div>
        </article>):<p className="tool-note">Für Sammeln und Kürschnern liegen aktuell keine passenden Marktpreise vor.</p>}
      </section>
      <div className="assistant-evidence-grid">
        <article className="assistant-evidence-card">
          <small>THEORETISCHER KANDIDAT</small>
          <strong>{assistantFarm[0]?assistantFarm[0].mob+" · "+assistantFarm[0].zone:"Keine passende Farm"}</strong>
          <span>{assistantFarm[0]?fmt(assistantFarm[0].goldPerHour)+" geschätzter Wert nach 5 % Gebühr / Std.":"Für dieses Level fehlen bewertbare Drops."}</span>
          <p>Höchster Rechenwert innerhalb unserer derzeit hinterlegten Farmspot-Datenbank – keine Aussage über den besten Farm in ganz Azeroth.</p>
        </article>
        <article className="assistant-evidence-card">
          <small>DROP-MESSDATEN · EVERLOOT</small>
          <strong>{assistantEverlootFarm[0]?assistantEverlootFarm[0].mob+" · "+assistantEverlootFarm[0].zone:"Noch kein passender Messdaten-Kandidat"}</strong>
          <span>{assistantEverlootFarm.length?assistantEverlootFarm[0].measuredCount+" Drop(s) mit Everloot-Daten · "+fmt(assistantEverlootFarm[0].goldPerHour)+" / Std. rechnerisch":"Für die passenden Farmspots liegen aktuell keine exakt zugeordneten Everloot-Drops vor."}</span>
          <p>{assistantMeasuredDropCount} gemessene Drop-Zuordnungen in den fünf angezeigten Kandidaten. Everloot misst Lootfenster, nicht die tatsächliche Gold-pro-Stunde-Leistung.</p>
        </article>
        <article className="assistant-evidence-card">
          <small>REALISTISCHE FARM-LEISTUNG</small>
          <strong>Noch nicht messbar</strong>
          <span>Keine verifizierten Laufzeit- oder Ertragsmessungen</span>
          <p>Für eine realistische Rangliste fehlen echte Testläufe mit Dauer, Kills, Beute, Laufwegen, Respawns und Konkurrenz. Deine Killrate ist eine Szenario-Eingabe, kein Messwert.</p>
        </article>
      </div>
      <p className="tool-note">Die vier Zeitfenster sind Szenario-Rechnungen mit deiner angenommenen Killrate ({assistantKills}/Stunde). Sie zeigen denselben Kandidaten über unterschiedliche Zeiträume, nicht vier unabhängig ermittelte Empfehlungen. Preise stammen aus den geladenen Auktionshausdaten; Dropchancen sind je nach Item Everloot-Messdaten oder Umbral-Schätzungen. Eine pauschale Auktionshausgebühr von 5 % wird abgezogen. Laufwege, Respawns, Konkurrenz, Verkaufsdauer und nicht verkaufte Ware sind nicht eingerechnet.</p>
      <div className="movers-grid">
        <div><h3><Database size={17}/> Was herstellen?</h3>{assistantCrafts.slice(0,3).map((row,index)=><div className="mover-row assistant-item-row" key={row.recipe.recipeId}><span className="assistant-row-main"><span className="assistant-item-title">{row.output.icon&&<img src={"https://wow.zamimg.com/images/wow/icons/medium/"+row.output.icon+".jpg"} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>}<span>#{index+1} {row.output.name}</span></span><small>Material {fmt(row.cost)} · Gebühr {fmt(row.auctionFee)} · Nettomarge {row.margin.toLocaleString("de-DE",{maximumFractionDigits:1})}%</small></span><strong className="trend-up">+{fmt(row.profit)}</strong></div>)}{!assistantCrafts.length&&<p className="tool-note">Mit den aktuellen Preisen und deinem Budget wurde kein vollständig bepreistes Rezept mit positiver Marge gefunden.</p>}<p className="tool-note">Nettomarge pro Herstellung: Marktwert des Outputs minus alle gelisteten Materialien und die eingestellte Auktionshausgebühr ({auctionFeePercent} %). Keine Verkaufsgarantie eingerechnet.</p></div>
        <div><h3><TrendingDown size={17}/> Was beobachten / günstig einkaufen?</h3>{assistantMarket.map(row=><div className="mover-row assistant-item-row" key={row.item.id}><span className="assistant-row-main"><span className="assistant-item-title">{row.item.icon&&<img src={"https://wow.zamimg.com/images/wow/icons/medium/"+row.item.icon+".jpg"} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none";}}/>}<span>{row.item.name}</span></span><small>{row.item.soldPerDay.toLocaleString("de-DE",{maximumFractionDigits:1})} Verkäufe/Tag · {row.discount.toLocaleString("de-DE",{maximumFractionDigits:1})}% unter 3T-Median · Score {row.score}</small></span><strong>{fmt(row.item.marketPrice)}</strong></div>)}{!assistantMarket.length&&<p className="tool-note">Keine ausreichend belastbaren Trenddaten verfügbar.</p>}<p className="tool-note">Es werden nur liquide Items mit mindestens 4 Preispunkten, mindestens 5 % Abstand zum 3-Tage-Median und begrenzter Preisspanne angezeigt. Der Score berücksichtigt Rabatt, Verkäufe, Angebote und Schwankung. Ein niedrigerer Preis ist kein Nachweis für eine Erholung.</p></div>
      </div>
      <p className="tool-note">Datenbasis: aktuell geladene Umbral-Marktdaten, hinterlegte Rezeptmaterialien und Farmspot-Schätzungen. Das Level grenzt Farmspots auf passende Levelbereiche ein; die Berufsauswahl wird gespeichert und dient als Profilkontext, da die Rezeptdaten nicht für alle Rezepte verlässliche Berufszuordnungen enthalten. Der Assistent berechnet keine garantierten Gewinne. Bei unvollständigen Marktpreisen werden Rezepte nicht empfohlen. Farmwerte sind theoretische Brutto-Erwartungswerte und keine gemessenen Gold-pro-Stunde-Ergebnisse.</p>
    </div>}

    {tab==="history"&&<div className="tool-content">
      <div className="tool-row"><div><h3>Preisverlauf</h3><p>Ab jetzt werden bei jedem Abruf lokale Preispunkte gesammelt. Ältere Daten werden nicht rückwirkend ergänzt.</p></div>
        <select value={selected?.id||0} onChange={e=>setSelectedId(Number(e.target.value))}>{items.slice(0,500).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
      {selected&&<><div className="history-summary"><div><small>AKTUELLER MARKTWERT</small><strong>{fmt(selected.marketPrice)}</strong></div><div><small>HISTORISCHES TIEF</small><strong>{fmt(min)}</strong></div><div><small>HISTORISCHES HOCH</small><strong>{fmt(max)}</strong></div><div><small>GESAMMELTE PUNKTE</small><strong>{points.length}</strong></div></div>
      {points.length>1?<div className="price-chart"><svg viewBox="0 0 800 190" role="img" aria-label="Lokaler Preisverlauf"><polyline fill="none" stroke="#e4b85c" strokeWidth="3" strokeLinejoin="round" points={points.map((p,index)=>{const x=12+index/(Math.max(points.length-1,1))*776;const y=174-((p.price-min)/(max-min||1))*150;return x+","+y;}).join(" ")}/></svg></div>:<div className="tool-empty"><ChartLine size={24}/><strong>Noch nicht genug Preisdaten</strong><span>Nach mindestens zwei Preisabrufen erscheint hier ein Verlauf.</span></div>}</>}
    </div>}

    {tab==="movers"&&<div className="tool-content movers-grid">
      <div><h3><TrendingUp size={17}/> Top-Aufsteiger (24h)</h3>{rising.map(i=><div className="mover-row" key={i.id}><span>{i.name}</span><strong className="trend-up">+{i.change24h.toLocaleString("de-DE")}%</strong></div>)}</div>
      <div><h3><TrendingDown size={17}/> Top-Verlierer (24h)</h3>{falling.map(i=><div className="mover-row" key={i.id}><span>{i.name}</span><strong className="trend-down">{i.change24h.toLocaleString("de-DE")}%</strong></div>)}</div>
      <p className="tool-note">Quelle: 24-Stunden-Veränderung von Umbral Market. Das sind Marktbewegungen, keine garantierten Gewinnchancen.</p>
    </div>}

    {tab==="opportunities"&&<div className="tool-content">
      <div className="farmdb-intro"><div><h3><TrendingUp size={17}/> Marktchancen</h3><p>Zeigt nur mögliche Kauf-/Flip-Kandidaten mit mindestens 4 Preispunkten über mindestens 3 Tage, mindestens 1 Verkauf/Tag und 3 aktiven Angeboten. Stark schwankende oder zuletzt stark einbrechende Preise werden aussortiert. Der aktuelle Marktwert muss mindestens 15 % unter dem 7-Tage-Median liegen; der rechnerische Wiederverkauf muss nach Gebühr mindestens 15 % Marge bieten.</p></div></div>
      {!marketOpportunities.length&&<div className="tool-empty opportunity-status">
        <TrendingUp size={24}/>
        <strong>{opportunityEligibleItems.length===0?"Noch keine ausreichend liquiden Items":opportunityHistoryReady===0?"Preishistorie wird aufgebaut":"Aktuell keine passenden Marktchancen"}</strong>
        <span>{opportunityEligibleItems.length===0
          ?"Aktuell gibt es in diesem Realm und dieser Fraktion keine Items, die bereits die Mindestanforderungen an Marktwert, Angebote und Verkäufe erfüllen."
          :opportunityHistoryReady===0
            ?`Für ${opportunityEligibleItems.length} grundsätzlich passende, liquide Items werden bereits Daten gesammelt. ${opportunityItemsWithHistory} davon haben mindestens einen historischen Preispunkt; ${opportunityHistoryReady} erfüllen bereits die vollständige Mindesthistorie (mindestens 4 Punkte über 72 Stunden). Der längste Beobachtungszeitraum eines einzelnen Items beträgt bisher ${(opportunityBestSpan/3600000).toLocaleString("de-DE",{maximumFractionDigits:1})} von 72 Stunden.`
            :`${opportunityHistoryReady} liquide Items verfügen bereits über mindestens 4 Preispunkte über 3 Tage. Keines davon erfüllt momentan zusätzlich beide Preis- und Margenschwellen.`}</span>
        {opportunityEligibleItems.length>0&&opportunityHistoryReady===0&&<div className="opportunity-progress"><span style={{width:opportunityProgress+"%"}}/></div>}
        {opportunityEligibleItems.length>0&&opportunityHistoryReady===0&&<small>{opportunityProgress}% des benötigten Zeitraums beim am längsten beobachteten Item erreicht · Datensammlung läuft automatisch weiter.</small>}
      </div>}
      <div className="opportunity-list">{marketOpportunities.map((row,index)=><div className="opportunity-row" key={row.item.id}>
        <span className="rank-number">#{index+1}</span><div className="opportunity-name"><strong>{row.item.name}</strong><small>{row.item.soldPerDay.toLocaleString("de-DE",{maximumFractionDigits:1})} Verkäufe/Tag · {row.offers} Angebote · {row.samples} Preispunkte</small></div>
        <strong className="trend-up">−{row.discount.toLocaleString("de-DE",{maximumFractionDigits:1})}% zum 7T-Median</strong><strong>{fmt(row.item.minPrice)}</strong><a href={row.item.url} target="_blank" rel="noreferrer">Markt ↗</a>
        <small>Median {fmt(row.reference)} · Netto-Marge {row.flipMargin.toLocaleString("de-DE",{maximumFractionDigits:1})}% · Schwankung {row.volatility.toLocaleString("de-DE",{maximumFractionDigits:1})}% · Score {row.opportunityScore}/100</small>
      </div>)}</div>
      <p className="tool-note">{marketOpportunities.length} Kandidaten erfüllen aktuell alle Filter. Grundlage ist der Median der gemeinsamen Preishistorie der letzten 7 Tage. Die Marge kalkuliert den Einkauf zum niedrigsten Angebot und einen möglichen Wiederverkauf zum historischen Median abzüglich der eingestellten Gebühr. Der Score gewichtet Netto-Marge, Rabatt, Liquidität und historische Preisschwankung; stark fallende oder volatile Kandidaten werden ausgeschlossen. Das bleibt eine rechnerische Chance, kein garantierter Verkauf: Gebührenannahme, Preisrückkehr, Nachfrage und tatsächliche Verkaufserlöse können abweichen. Ohne genügend Historie wird ein Item bewusst nicht angezeigt.</p>
    </div>}

    {tab==="crafting"&&<div className="tool-content">
      <div className="farmdb-intro"><div><h3><Database size={17}/> Crafting-Rechner</h3><p>Wähle ein fertiges Item und füge die benötigten Materialien manuell hinzu. Die Preise stammen aus dem aktuellen Umbral-Markt.</p></div></div>
      <div className="tool-form craft-form">
        <label>Fertiges Item<select value={craftOutputId} onChange={e=>selectCraftOutput(e.target.value)}><option value="">Item auswählen</option>{items.filter(i=>!/^(rezept|recipe)\s*:/i.test(i.name.trim())).map(i=><option key={i.id} value={i.id}>{i.name} · {fmt(i.marketPrice)}</option>)}</select></label>
        <label>Anzahl Herstelllungen<input type="number" min="1" step="1" value={craftBatch} onChange={e=>setCraftBatch(e.target.value)}/></label>
        <label>Auktionshausgebühr (%)<input type="number" min="0" max="100" step="0.5" value={auctionFeePercent} onChange={e=>setAuctionFeePercent(e.target.value)}/></label>
      </div>
      {craftOutput&&craftOutput.marketPrice<=0&&<label className="craft-output-price">Manueller Verkaufspreis des Ausgabe-Items (Gold)<input type="number" min="0" step="0.01" value={craftOutputPrice} onChange={e=>setCraftOutputPrice(e.target.value)} placeholder="z. B. 125.50"/></label>}
      <div className="craft-materials">
        <div className="tool-row"><div><h3>Materialien pro Herstellung</h3><p>{selectedRecipe?`Reagenzien automatisch aus dem Rezept „${selectedRecipe.recipeName}“ geladen.`:"Wähle ein Item mit hinterlegtem Rezept oder füge Materialien manuell hinzu."} Mengen und Marktpreise kannst du anpassen.</p></div><button onClick={addCraftMaterial}><Plus size={15}/> Material hinzufügen</button></div>
        {craftMaterials.map((row,index)=><div className="craft-material-row" key={index}>
          <label>Material<select value={row.id} onChange={e=>setCraftMaterials(old=>old.map((entry,i)=>i===index?{...entry,id:e.target.value,name:items.find(item=>String(item.id)===e.target.value)?.name||entry.name}:entry))}><option value="">Material auswählen</option>{row.name&&!row.id&&<option value="">{row.name} · kein Marktpreis geladen</option>}{items.filter(i=>!/^(rezept|recipe)\s*:/i.test(i.name.trim())).map(i=><option key={i.id} value={i.id}>{i.name} · {fmt(i.marketPrice)}</option>)}</select></label>
          <label>Menge<input type="number" min="0.01" step="0.01" value={row.quantity} onChange={e=>setCraftMaterials(old=>old.map((entry,i)=>i===index?{...entry,quantity:e.target.value}:entry))}/></label>
          <strong>{craftMaterialRows[index]?.item?fmt(craftMaterialRows[index]?.cost||0):"Kein Marktpreis"} / Herstellung</strong>
          <button onClick={()=>setCraftMaterials(old=>old.length>1?old.filter((_,i)=>i!==index):[{id:"",name:"",quantity:"1"}])} aria-label="Material entfernen"><Trash2 size={15}/></button>
        </div>)}
      </div>
      {craftReady&&<div className="history-summary craft-summary">
        <div><small>VERKAUFSWERT · {craftCount} STK.</small><strong>{fmt(craftGross)}</strong></div>
        <div><small>MATERIALKOSTEN</small><strong>{fmt(craftMaterialsCost)}</strong></div>
        <div><small>AUKTIONSHAUSGEBÜHR</small><strong>{fmt(craftAuctionFee)}</strong></div>
        <div><small>NETTOERGEBNIS / CHARGE</small><strong className={craftNet>=0?"trend-up":"trend-down"}>{craftNet>=0?"+":""}{fmt(craftNet)}</strong></div>
      </div>}
      {!craftReady&&<div className="tool-empty"><Database size={24}/><strong>Crafting konfigurieren</strong><span>Wähle das fertige Item und mindestens ein Material aus, um die Kalkulation zu sehen.</span></div>}
      {craftReady&&<p className="tool-note">Rechnung auf Basis der aktuellen Marktwerte: Verkaufspreis minus Materialkosten und der eingestellten Auktionshausgebühr von {auctionFeePercent} %. Der Gebührensatz ist anpassbar und sollte passend zum Auktionshaus geprüft werden. Nicht enthalten sind Einlagen, Herstellungsprocs, zusätzliche Kosten, Preisänderungen und nicht verkaufte Ware. Das Ergebnis ist eine Schätzung, kein garantierter Gewinn.</p>}
    </div>}

    {tab==="watch"&&<div className="tool-content">
      <h3><Star size={17}/> Favoriten</h3>
      <div className="watch-list">{favoriteItems.map(i=><div className="watch-row" key={i.id}><span>{i.name}</span><strong>{fmt(i.marketPrice)}</strong><button onClick={()=>toggleFavorite(i.id)} aria-label="Favorit entfernen"><Trash2 size={15}/></button><a href={i.url} target="_blank" rel="noreferrer">Item öffnen</a></div>)}{!favoriteItems.length&&<p className="tool-note">Noch keine Favoriten. Füge Items über die Auswahl unten hinzu.</p>}</div>
      <div className="tool-form"><label>Item zu Favoriten hinzufügen<select id="favorite-select" defaultValue=""><option value="" disabled>Item auswählen</option>{items.slice(0,1000).filter(i=>!favorites.includes(i.id)).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label><button onClick={()=>{const el=document.getElementById("favorite-select") as HTMLSelectElement|null;if(el?.value)toggleFavorite(Number(el.value));}}> <Plus size={15}/> Hinzufügen</button></div>
      <h3><Bell size={17}/> Preisalarme</h3>
      <div className="tool-form"><label>Item<select value={alertItem} onChange={e=>setAlertItem(e.target.value)}><option value="">Item auswählen</option>{items.slice(0,1000).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label><label>Zielpreis in Gold<input value={alertPrice} onChange={e=>setAlertPrice(e.target.value)} type="number" min="0" step="0.01" placeholder="z. B. 25"/></label><button onClick={addAlert}><Plus size={15}/> Alarm erstellen</button></div>
      {alerts.map(a=><div className="watch-row" key={a.id}><span>{a.itemName} · unter {fmt(a.target)}</span><strong>{a.fired?"Ziel erreicht":a.active?"Aktiv":"Pausiert"}</strong><button onClick={()=>setAlerts(old=>old.filter(x=>x.id!==a.id))} aria-label="Alarm löschen"><Trash2 size={15}/></button></div>)}
      <p className="tool-note">Alarme werden geprüft, wenn die Seite geöffnet ist und neue Marktdaten geladen werden. Keine Push-Benachrichtigung im Hintergrund.</p>
    </div>}


    {tab==="farmmap"&&<div className="tool-content">
      <div className="farmdb-intro"><div><h3><MapPin size={17}/> Azeroth-Karte · WoW Forever</h3><p>Ein Punkt steht für ein Gebiet, die Zahl zeigt dort hinterlegte Farmspots. Klick wählt das Gebiet aus; zur Route fügst du einen Spot anschließend bewusst über „Route +“ hinzu.</p></div><span className="farmmap-native-tag">LIVE FARMKARTE</span></div>
      <FarmRouteMap spots={farmSpots} routeIds={mapRouteIds} selectedZone={mapZone} onSelectZone={setMapZone} />
      <div className="farmdb-intro farmmap-native-heading"><div><h3><MapPin size={17}/> Deine Farmspots & Live-Marktpreise</h3><p>Gebiet auswählen, hinterlegte Farmspots und Drops mit den aktuellen Preisen deines Realms vergleichen.</p></div></div>
      <section className="farmmap-tools-panel">
        <div className="farmmap-tools-title"><div><strong><MapPin size={14}/> Farmspot-Marker</strong><small>Ein Marker pro Gebiet. Die Zahl zeigt, wie viele Farmspots dort hinterlegt sind; die Position markiert nur die Gebietsmitte.</small></div><span>{mapContinentSpots.length} Spots auf diesem Kontinent</span></div>
        <div className="farmmap-marker-list">{mapContinentMarkers.map((marker,index)=><button key={marker.spot.id+"-"+marker.zone} className={"farmmap-marker "+(mapZone===marker.zone?"active":"")} onClick={()=>setMapZone(marker.zone)}><span className="farmmap-marker-pin">{index+1}</span><span><b>{marker.zone}</b><small>{marker.spot.kind==="gather"?"Sammeln":marker.spot.kind==="skin"?"Kürschnern":"Mob-Farm"} · {marker.spot.mobs.map(mob=>mob.name).join(", ")}</small></span></button>)}</div>
      </section>
      <section className="farmmap-tools-panel">
        <div className="farmmap-tools-title"><div><strong><MapPin size={14}/> Dein persönlicher Farmplan</strong><small>Spots über die Karte oder die Auswahl hinzufügen. Deine Route wird für diesen Realm und diese Fraktion gespeichert.</small></div><span>{mapRouteSpots.length} Stopps</span></div>
        <div className="farmmap-route-actions"><select aria-label="Farmspot zur Route hinzufügen" value="" onChange={e=>{if(e.target.value&&!mapRouteIds.includes(e.target.value))setMapRouteIds(old=>[...old,e.target.value]);}}><option value="">Farmspot hinzufügen…</option>{farmSpots.filter(spot=>!mapRouteIds.includes(spot.id)).map(spot=><option key={spot.id} value={spot.id}>{spot.zone} · {spot.mobs.map(m=>m.name).join(", ")}</option>)}</select><button onClick={()=>setMapRouteIds([])} disabled={!mapRouteIds.length}>Route leeren</button></div>
        {mapRouteAnalysis.length?<><div className="farmmap-route-summary"><div><small>GEPLANTE STOPPS</small><strong>{mapRouteAnalysis.length}</strong></div><div><small>DROPS MIT LIVE-PREIS</small><strong>{new Set(mapRouteAnalysis.flatMap(row=>row.bestDrops.map(drop=>drop.name))).size}</strong></div><div><small>REALM / FRAKTION</small><strong>{realm.toUpperCase()} · {faction}</strong></div></div><ol className="farmmap-route-list">{mapRouteAnalysis.map((row,index)=><li className="farmmap-route-stop" key={row.spot.id}><span className="farmmap-route-number">{index+1}</span><span className="farmmap-route-stop-main"><b>{row.spot.zone}</b><small>{row.spot.kind==="mob"?"Mob-Farm":row.spot.kind==="gather"?"Sammeln":"Kürschnern"} · Lv. {row.spot.minLevel}–{row.spot.maxLevel} · {row.spot.mobs.map(m=>m.name).join(" · ")}</small><small>{row.pricedMobCount}/{row.spot.mobs.length} Mob-Gruppen mit bewerteten Drops · theoretischer Wert: {row.valuePer100Kills>0?fmt(row.valuePer100Kills):"keine Live-Preise"} je 100 Kills</small>{row.bestDrops.length>0&&<small className="farmmap-route-drops">Wertvolle Drops: {row.bestDrops.map(drop=>`${drop.name} (${fmt(drop.price)} · ${drop.chance}%)`).join(" · ")}</small>}</span><div><button aria-label="Stopp nach oben verschieben" disabled={index===0} onClick={()=>setMapRouteIds(old=>{const next=[...old];[next[index-1],next[index]]=[next[index],next[index-1]];return next;})}>↑</button><button aria-label="Stopp nach unten verschieben" disabled={index===mapRouteAnalysis.length-1} onClick={()=>setMapRouteIds(old=>{const next=[...old];[next[index],next[index+1]]=[next[index+1],next[index]];return next;})}>↓</button><button aria-label="Stopp entfernen" onClick={()=>setMapRouteIds(old=>old.filter(id=>id!==row.spot.id))}>×</button></div></li>)}</ol><p className="farmmap-empty-note">Die Werte je 100 Kills sind theoretische Brutto-Schätzungen aus hinterlegter Dropchance × durchschnittlicher Dropmenge × aktuellem Marktpreis. Sie sind keine Gold-pro-Stunde-Prognose und berücksichtigen weder Respawns noch Konkurrenz, Laufwege, Gebühren oder tatsächliche Verkaufbarkeit.</p></>:<p className="farmmap-empty-note">Noch keine Stopps. Wähle einen Marker oder füge einen Farmspot über die Auswahl hinzu. Deine Route und Reihenfolge werden gespeichert.</p>}
      </section>
      <section className="farmmap-tools-panel">
        <div className="farmmap-tools-title"><div><strong><Pickaxe size={14}/> Ressourcen in {mapZone}</strong><small>Hinterlegte Drops mit aktuellem Marktpreis für {realm.toUpperCase()} · {faction}</small></div><span>{mapZoneDrops.length} Drop-Einträge</span></div>
        <div className="farmmap-resource-filters">{[{id:"all",label:"Alle"},{id:"herbs",label:"Kräuter"},{id:"ore",label:"Erze & Steine"},{id:"loot",label:"Mob-Loot"}].map(filter=><button key={filter.id} className={mapResourceFilter===filter.id?"active":""} onClick={()=>setMapResourceFilter(filter.id)}>{filter.label}</button>)}</div>
        <div className="farmmap-resource-list">{mapResourceRows.length?mapResourceRows.map((row,index)=><div className="farmmap-resource-row" key={row.spot.id+"-"+row.mob.name+"-"+row.drop.item+"-"+index}><span><b>{row.drop.item}</b><small>{row.spot.zone} · {row.mob.name} · {row.drop.chance.toLocaleString("de-DE",{maximumFractionDigits:1})}%{row.drop.quantity&&row.drop.quantity!==1?" · Ø "+row.drop.quantity:""}</small></span><strong>{row.item?.marketPrice?fmt(row.item.marketPrice):"Kein Preis"}</strong>{row.item?.url&&<a href={row.item.url} target="_blank" rel="noreferrer">Markt ↗</a>}</div>):<p className="farmmap-empty-note">{mapResourceFilter==="ore"?"Für dieses Gebiet sind aktuell keine Erz- oder Stein-Drops hinterlegt.":"Keine passenden Ressourcen in diesem Gebiet hinterlegt."}</p>}</div>
      </section>
      <div className="farmmap-continent-switch">
        {(["Kalimdor","Eastern Kingdoms","Other"] as const).map(continent=><button key={continent} className={mapContinent===continent?"active":""} onClick={()=>{setMapContinent(continent);const first=farmAreas.find(area=>area.type==="zone"&&area.continent===continent);setMapZone(first?.name||"");}}>{continent==="Other"?"Weitere Gebiete":continent}</button>)}
      </div>
      <div className="farmmap-layout">
        <section className="farmmap-zone-panel"><div className="farmmap-panel-heading"><strong>{mapContinent==="Other"?"Weitere Gebiete":mapContinent}</strong><small>{mapZones.length} Gebiete</small></div><div className="farmmap-zone-grid">
          {mapZones.map(area=>{const count=farmSpots.filter(spot=>spot.zone===area.name||(spot.zones||[]).includes(area.name)).length;return <button key={area.id} className={"farmmap-zone "+(mapZone===area.name?"active":"")} onClick={()=>setMapZone(area.name)}><span>{area.name}</span><small>{count?count+" Farmspot"+(count===1?"":"s"):"Noch keine Farmspots"}{area.minLevel&&area.maxLevel?" · Lv. "+area.minLevel+"–"+area.maxLevel:""}</small></button>;})}
        </div></section>
        <section className="farmmap-detail"><div className="farmmap-panel-heading"><div><strong>{mapZone||"Gebiet auswählen"}</strong><small>{mapZoneSpots.length} hinterlegte Farmspots</small></div><button className="farmdb-expand" onClick={()=>{setFarmAreaFilter(mapZone);setTab("farmdb");}}>In Datenbank öffnen ↗</button></div>
          {mapZoneSpots.length?mapZoneSpots.map(spot=><article className="farmmap-spot" key={spot.id}>
            <div className="farmmap-spot-heading"><div><strong>{spot.mobs.map(mob=>mob.name).join(" · ")}</strong><small>{spot.kind==="mob"?"Mob-Farm":spot.kind==="gather"?"Sammeln":"Kürschnern"} · {spot.minLevel===300?"Berufsfertigkeit 300":"Level "+spot.minLevel+"–"+spot.maxLevel}{spot.profession?" · "+spot.profession:""}</small></div><button className={"farm-favorite "+(farmFavorites.includes(spot.id)?"active":"")} onClick={()=>toggleFarmFavorite(spot.id)} aria-label="Farmspot-Favorit umschalten"><Star size={14} fill={farmFavorites.includes(spot.id)?"currentColor":"none"}/></button><button className="farmmap-add-route" onClick={()=>setMapRouteIds(old=>old.includes(spot.id)?old:[...old,spot.id])} disabled={mapRouteIds.includes(spot.id)}>{mapRouteIds.includes(spot.id)?"In Route":"Route +"}</button></div>
            {spot.note&&<p>{spot.note}</p>}<div className="farmmap-drop-list">{spot.mobs.flatMap(mob=>mob.drops.map(drop=>{const live=findMarketItem(drop.item);return <div className="farmmap-drop" key={mob.name+"-"+drop.item}><span>{drop.item}<small>{mob.name} · {drop.chance.toLocaleString("de-DE",{maximumFractionDigits:1})}%{drop.quantity&&drop.quantity!==1?" · Ø "+drop.quantity+" Stück":""}</small></span><strong>{live?.marketPrice?fmt(live.marketPrice):"Kein Marktpreis"}</strong>{live?.url&&<a href={live.url} target="_blank" rel="noreferrer">Markt ↗</a>}</div>;}))}</div>
            <div className="farmdb-source"><span>{spot.evidence} · {spot.sourceLabel}</span><a href={spot.source} target="_blank" rel="noreferrer">Quelle ↗</a></div>
          </article>):<div className="tool-empty"><MapPin size={22}/><strong>Noch keine konkreten Farmspots</strong><span>Dieses Gebiet ist im Gebietsindex vorhanden, aber die Datenbank enthält dafür noch keine Mob- oder Drop-Einträge.</span></div>}
        </section>
      </div>
      <p className="tool-note">Marktpreise beziehen sich auf den aktuell gewählten Realm und die Fraktion. Dropchancen sind Umbral-Schätzungen. Ein fehlender Preis bedeutet, dass kein passendes Item in den geladenen Marktdaten gefunden wurde. Die Routenmarker sitzen in der Mitte der jeweiligen Gebietsfläche auf der Weltkarte, nicht an verifizierten Mob-Spawns. Die Linie zeigt die Reihenfolge der Gebiete, keine exakte Laufroute.</p>
    </div>}

    {tab==="farmloop"&&<div className="tool-content"><FarmLoopPanel items={items}/></div>}

    {tab==="farmdb"&&<div className="tool-content">
      <div className="farmdb-intro"><div><h3><MapPin size={17}/> Farmspot-Datenbank · WoW Forever</h3><p>{farmSpots.length} konkrete Farmspots mit Mob-Leveln und Dropchancen. Werte stammen aus der aktuellen Umbral-Auswertung und sind Schätzungen, keine garantierten Loot-Raten.</p></div><a href="https://umbralmarket.com/forever/gold/farming-spots" target="_blank" rel="noreferrer">Vollständige Gebietsliste ↗</a></div>
      <div className="farmdb-filters">
        <label><Search size={14}/><input value={farmSearch} onChange={e=>setFarmSearch(e.target.value)} placeholder="Gebiet, Mob oder Item suchen…"/></label>
        <select value={farmLevel} onChange={e=>setFarmLevel(e.target.value)}><option value="all">Alle Stufen</option><option value="1-20">Level 1–20</option><option value="20-40">Level 20–40</option><option value="40-50">Level 40–50</option><option value="50-60">Level 50–60</option><option value="professions">Berufe & Sammeln</option></select>
        <select value={farmKind} onChange={e=>setFarmKind(e.target.value)}><option value="all">Alle Farmarten</option><option value="mob">Mobs töten</option><option value="gather">Sammeln</option><option value="skin">Kürschnern</option></select>
        <select value={farmProfession} onChange={e=>setFarmProfession(e.target.value)}><option value="all">Alle Berufe</option><option value="Herbalism">Kräuterkunde</option><option value="Mining">Bergbau</option><option value="Skinning">Kürschnerei</option></select>
        <select value={farmAreaFilter} onChange={e=>setFarmAreaFilter(e.target.value)}><option value="">Alle Gebiete</option><option value="__favorites__">Meine Farmfavoriten</option>{farmAreas.filter(a=>a.type==="zone").map(a=><option key={a.id} value={a.name}>{a.name}</option>)}</select>
      </div>
      <div className="farmdb-count">{visibleFarmSpots.length} von {farmSpots.length} Farmspots angezeigt</div> <button className="farmdb-favorites-filter" onClick={()=>setFarmAreaFilter(old=>old==="__favorites__"?"":"__favorites__")}>Favoriten: {farmFavorites.length}</button><div className="farmdb-grid">{visibleFarmSpots.map(spot=><article className={"farmdb-card "+(isSpotExpanded(spot.id)?"expanded":"")} key={spot.id}>
        <div className="farmdb-card-top"><button className={"farm-favorite "+(farmFavorites.includes(spot.id)?"active":"")} onClick={()=>toggleFarmFavorite(spot.id)} aria-label="Farmspot-Favorit umschalten"><Star size={15} fill={farmFavorites.includes(spot.id)?"currentColor":"none"}/></button><div><span className="farmdb-zone"><MapPin size={12}/>{spot.zone}</span><h4><button type="button" className="farmdb-title-button" aria-expanded={isSpotExpanded(spot.id)} onClick={()=>toggleExpandedSpot(spot.id)}>{spot.mobs.length===1?spot.mobs[0].name:spot.kind==="gather"?spot.mobs[0].name:spot.zone}</button></h4><small>{spot.continent} · {spot.minLevel===300?"Berufsfertigkeit 300":"Level "+spot.minLevel+"–"+spot.maxLevel}</small></div><span className="farmdb-kind">{spot.kind==="mob"?"Mob-Farm":spot.kind==="gather"?"Sammeln":"Kürschnern"}</span></div>
        {spot.profession&&<div className="farmdb-profession">{spot.profession}{spot.skill?" · Skill "+spot.skill:""}{spot.spawnPoints?" · "+spot.spawnPoints.toLocaleString("de-DE")+" Spawnpunkte":""}</div>}
        {(isSpotExpanded(spot.id)?spot.mobs:spot.mobs.slice(0,1)).map(mob=><div className="farmdb-mob" key={mob.name}><strong>{mob.name} <small>Lv. {mob.minLevel}{mob.maxLevel!==mob.minLevel?"–"+mob.maxLevel:""}</small></strong><div className="farmdb-drops">{mob.drops.map(drop=>{const live=findMarketItem(drop.item);return <div className="farmdb-drop" key={drop.item}><span>{live?.url?<a href={live.url} target="_blank" rel="noreferrer">{drop.item}</a>:drop.item}{drop.quantity&&drop.quantity!==1?" ×"+drop.quantity:""}</span><span>{drop.chance.toLocaleString("de-DE",{maximumFractionDigits:1})}%{live?.marketPrice?" · "+fmt(live.marketPrice):""}</span></div>;})}</div></div>)}
        {spot.zones&&<p className="farmdb-zones">Gebiete: {spot.zones.join(" · ")}</p>}
        {spot.note&&<p className="farmdb-note">{spot.note}</p>}
        <button type="button" className="farmdb-expand" aria-expanded={isSpotExpanded(spot.id)} onClick={()=>toggleExpandedSpot(spot.id)}>{isSpotExpanded(spot.id)?"Details schließen":`Alle ${spot.mobs.length} Mobs & Drops anzeigen`} <ChevronDown size={13}/></button>
        <div className="farmdb-source"><span>{spot.evidence}</span><a href={spot.source} target="_blank" rel="noreferrer">{spot.sourceLabel} ↗</a></div>
      </article>)}</div>
      {!visibleFarmSpots.length&&<div className="tool-empty"><MapPin size={24}/><strong>Keine passenden Farmspots</strong><span>Ändere Suche oder Filter.</span></div>}
      <div className="farmarea-index">
        <div className="farmarea-heading"><div><h3>Interaktive Gebietsauswahl</h3><p>Gebiete anklicken, um passende Farmspots zu filtern · 44 Gebiete · 29 Dungeons · 3 Raids</p></div><a href="https://azerothtools.com/forever/maps/azeroth" target="_blank" rel="noreferrer">Interaktive Forever-Karte ↗</a></div>
        <div className="farmarea-columns">
          {(["Kalimdor","Eastern Kingdoms","Other"] as const).map(continent=><div className="farmarea-column" key={continent}><h4>{continent==="Other"?"Weitere Gebiete":continent}</h4>{farmAreas.filter(a=>a.continent===continent).map(area=><button className={"farmarea-row farmarea-select "+(farmAreaFilter===area.name?"active":"")} key={area.id} onClick={()=>{setFarmAreaFilter(old=>old===area.name?"":area.name);setFarmLevel("all");}}><span>{area.name}</span><small>{area.type==="zone"?"Gebiet":area.type==="dungeon"?"Dungeon":"Raid"}{area.minLevel&&area.maxLevel?" · "+area.minLevel+"–"+area.maxLevel:""}</small></button>)}</div>)}
        </div>
        <p className="tool-note">Der Index zeigt die auf der Forever-Karte dokumentierten Orte. Ein Index-Eintrag bedeutet noch nicht, dass dort bereits konkrete Drops oder Routen verifiziert sind.</p>
      </div>
      <p className="tool-note">Datenbasis: Umbral Market. Werte sind Schätzungen aus der Quelle, keine garantierten Dropchancen. Aktuelle Auktionshauspreise werden anhand deutscher und englischer Itemnamen zugeordnet. Die Datenbank enthält jetzt 28 Kräuter- und 10 Erz-Nodes mit Skill-Anforderung, dokumentierten Spawnpunkten und den von Umbral ausgewiesenen Vorkommensgebieten.</p>
    </div>}

    {tab==="potential"&&<div className="tool-content">
      <div className="farmdb-intro"><div><h3><TrendingUp size={17}/> Farm Ranking · Gold pro Stunde</h3><p>Realm- und fraktionsabhängige Marktpreise. Echte eigene Farmtests und theoretische Drop-Schätzungen werden getrennt angezeigt – ohne Messwerte als garantierten Ertrag auszugeben.</p></div></div>
      <section className="assistant-farm-comparison"><div className="assistant-farm-comparison-heading"><div><h3>Eigene Farmtests · gemessene G/Std.</h3><p>Trage den tatsächlich erzielten Nettoerlös und die Dauer eines Runs ein. Die Werte werden lokal für diesen Realm und diese Fraktion gespeichert.</p></div><small>{measuredFarmRanking.length} Messungen</small></div><div className="tool-form"><label>Farm / Route<input value={farmRunName} onChange={e=>setFarmRunName(e.target.value)} placeholder="z. B. Burning Steppes – Kräuter"/></label><label>Nettoerlös (Gold)<input type="number" min="0.01" step="0.01" value={farmRunGold} onChange={e=>setFarmRunGold(e.target.value)} placeholder="z. B. 42.5"/></label><label>Dauer (Minuten)<input type="number" min="1" step="1" value={farmRunMinutes} onChange={e=>setFarmRunMinutes(e.target.value)}/></label><button onClick={addFarmRun}><Plus size={15}/> Messung speichern</button></div>{measuredFarmRanking.length?measuredFarmRanking.map((run,index)=><article className="assistant-farm-candidate" key={run.id}><div className="assistant-farm-candidate-rank">#{index+1}</div><div className="assistant-farm-candidate-main"><strong>{run.name}</strong><span>{run.minutes} Minuten · {new Date(run.recordedAt).toLocaleDateString("de-DE")} · eigener Test</span></div><div className="assistant-farm-candidate-value"><strong>{fmt(run.goldPerHour*10000)}</strong><small>G / Std.</small></div><button onClick={()=>setFarmRuns(old=>old.filter(row=>row.id!==run.id))} aria-label="Messung löschen"><Trash2 size={15}/></button></article>):<p className="tool-note">Noch keine eigenen Farmtests. Erst nach einer Messung erscheinen hier echte persönliche Gold-pro-Stunde-Werte.</p>}</section>
      <div className="farmdb-filters farm-potential-controls">
        <label>Mobs pro Stunde<input type="number" min="1" max="2000" step="1" value={farmKillsPerHour} onChange={e=>setFarmKillsPerHour(e.target.value)} /></label>
        <span>Deine geschätzte Killrate · wird auf jeden Mob einzeln angewendet · {farmDropCoverage} von {farmDropTotal} unterschiedlichen Drop-Items mit aktuellem Marktpreis ({farmDropCoveragePercent} %)</span>
      </div>
      {unmatchedFarmDrops.length>0&&<details className="farmdb-unmatched"><summary>{unmatchedFarmDrops.length} Drop-Items ohne zuordenbaren Marktpreis anzeigen</summary><p>{unmatchedFarmDrops.join(" · ")}</p><small>Die Namen stammen aus der Farmspot-Datenbank. Prüfe Realm, Fraktion und die englischen Itemnamen in den Marktdaten.</small></details>}
      {farmKills>0&&Number.isFinite(farmKills)?<div className="farm-potential-list">{farmPotential.slice(0,20).map((row,index)=><article className="farm-potential-row" key={row.id}>
        <span className="rank-number">#{index+1}</span><div className="farm-potential-main"><strong><a className="farm-potential-mob-link" href={"https://www.wowhead.com/classic/search?q="+encodeURIComponent(row.mob)} target="_blank" rel="noreferrer" title={"Mob bei Wowhead suchen: "+row.mob}>{row.mob}</a></strong><small>{row.zone} · {row.pricedDrops.length} von {row.totalDrops} Drops bepreist · {row.evidence}</small></div>
        <div className="farm-potential-value"><strong>{fmt(row.goldPerHour)}</strong><small>erwartet / Std.</small></div>
        <div className="farm-potential-detail">{row.pricedDrops.map(drop=><span key={drop.item}>{drop.url?<a className="farm-potential-item-link" href={drop.url} target="_blank" rel="noreferrer" title={"Item-ID "+drop.itemId+" bei Umbral Market öffnen"}>{drop.item}</a>:drop.item}: {drop.chance.toLocaleString("de-DE",{maximumFractionDigits:1})}% · {fmt(drop.price)}{drop.measured?" · Everloot "+drop.tier+" ("+drop.measuredDrops+"/"+drop.measuredWindows+" Lootfenster, "+drop.reporters+" Reporter)": " · Umbral-Schätzung"}</span>)}</div>
      </article>)}</div>:<div className="tool-empty"><Pickaxe size={24}/><strong>Killrate eingeben</strong><span>Trage ein, wie viele Exemplare eines einzelnen Mobs du pro Stunde ungefähr tötest.</span></div>}
      {!farmPotential.length&&<p className="tool-note">Für die hinterlegten Drops wurden in den aktuell geladenen Marktdaten keine passenden Itempreise gefunden. Prüfe, ob die Items im gewählten Realm und der Fraktion gelistet sind.</p>}
      <p className="tool-note">Modellierte Mob-Farms – kein gemessener Gold-pro-Stunde-Wert. Wichtig: Die Mob-Liste enthält keine Kräuter- oder Erz-Nodes; diese werden separat nach Wert je erfolgreichem Knoten verglichen. Das ist ein theoretischer Erwartungswert pro Stunde – keine echte Gold-pro-Stunde-Messung. Die 5 % Auktionshausgebühr sind bereits abgezogen. Die Rechnung nutzt Dropchance × durchschnittliche Menge × aktuellen Marktwert und deine eingetragene Rate. Everloot-Raten sind Anteile geöffneter Lootfenster (nicht tatsächliche Kill-Zähler) und werden nur bei exaktem NPC-Namen plus Item-ID-Abgleich eingesetzt; die Hochrechnung auf deine Killrate bleibt deshalb eine Näherung. Nicht zugeordnete Werte stammen aus Umbral-Schätzungen. Nicht eingepreist sind Loot-Varianz, Laufwege, Respawns, Konkurrenz, Verkaufsdauer, Auktionshausgebühren oder nicht verkaufte Ware. Die 5 % Auktionshausgebühr wird pauschal abgezogen. Die Killrate gilt jeweils für den einzelnen Mob, nicht für alle Mobs eines Gebiets zusammen.</p>
    </div>}

    {tab==="farms"&&<div className="tool-content">
      <div className="tool-row"><div><h3><Pickaxe size={17}/> Farmspot-Rechner</h3><p>Trage deine gemessene Ausbeute ein. Der Rechner bewertet sie zum aktuellen Marktwert, falls das Item gefunden wird.</p></div></div>
      <div className="tool-form"><label>Farmspot / Route<input value={farmName} onChange={e=>setFarmName(e.target.value)} placeholder="z. B. Silithus – Elementare"/></label><label>Itemname<input value={farmItem} onChange={e=>setFarmItem(e.target.value)} placeholder="Exakter Itemname"/></label><label>Menge pro Run<input type="number" min="1" value={farmQty} onChange={e=>setFarmQty(e.target.value)}/></label><label>Stunden pro Run<input type="number" min="0.1" step="0.1" value={farmHours} onChange={e=>setFarmHours(e.target.value)}/></label><label>Kosten pro Stunde (G)<input type="number" min="0" value={farmCosts} onChange={e=>setFarmCosts(e.target.value)}/></label><button onClick={addFarm}><Plus size={15}/> Farmspot speichern</button></div>
      {farms.map(f=>{const current=findMarketItem(f.itemName);const price=current?.marketPrice||f.price;const perHour=(f.quantity*f.hours?f.quantity/f.hours:0)*price-f.costs;return <div className="farm-result" key={f.id}><div><strong>{f.name}</strong><small>{f.quantity} × {f.itemName} · {f.hours} Std.</small></div><strong>{fmt(perHour)} / Std.</strong><button onClick={()=>setFarms(old=>old.filter(x=>x.id!==f.id))} aria-label="Farmspot löschen"><Trash2 size={15}/></button></div>;})}
      <p className="tool-note">Schätzung auf Basis deiner eingetragenen Menge und des Marktwerts. Nicht enthalten: Verkaufsgebühren, nicht verkaufte Ware, Konkurrenz oder Respawn-Zeiten.</p>
    </div>}

    {tab==="drops"&&<div className="tool-content">
      <h3><Database size={17}/> Drop-Datenbank</h3>
      <p>Hier kannst du beobachtete Drops dokumentieren. Einträge sind zunächst unbestätigt und werden nicht als offizielle Dropchancen ausgegeben.</p>
      <div className="tool-form"><label>Itemname<input value={dropName} onChange={e=>setDropName(e.target.value)} placeholder="Drop-Item"/></label><label>Dropchance (%)<input type="number" min="0.01" max="100" step="0.01" value={dropChance} onChange={e=>setDropChance(e.target.value)}/></label><label>Menge pro Drop<input type="number" min="1" value={dropQty} onChange={e=>setDropQty(e.target.value)}/></label><label>Marktwert pro Item (G)<input type="number" min="0" step="0.01" value={dropPrice} onChange={e=>setDropPrice(e.target.value)} placeholder="optional"/></label><label>Quelle / Mob / Gebiet<input value={dropSource} onChange={e=>setDropSource(e.target.value)} placeholder="Wo wurde es beobachtet?"/></label><button onClick={addDrop}><Plus size={15}/> Drop dokumentieren</button></div>
      {drops.map(d=><div className="farm-result" key={d.id}><div><strong>{d.itemName}</strong><small>{d.source} · {d.chance}% · Menge {d.quantity} · {d.verified?"Verifiziert":"Eigene Beobachtung"}</small></div><strong>{d.price?fmt(d.price*d.quantity*d.chance/100)+" Erwartungswert": "Kein Preis"}</strong><button onClick={()=>setDrops(old=>old.filter(x=>x.id!==d.id))} aria-label="Drop löschen"><Trash2 size={15}/></button></div>)}
      {!drops.length&&<div className="tool-empty"><Database size={24}/><strong>Noch keine Drop-Daten</strong><span>Es werden keine Dropchancen erfunden. Füge eigene Beobachtungen hinzu.</span></div>}
      <p className="tool-note">Dropchancen sind nur so zuverlässig wie die zugrunde liegende Stichprobe. Eigene Einträge sind nicht automatisch verifiziert.</p>
    </div>}
    </div>
  </details>;
}
