export type FarmDrop = { item: string; chance: number; quantity?: number };
export type FarmMob = { name: string; minLevel: number; maxLevel: number; drops: FarmDrop[] };
export type FarmSpot = {
  id: string; zone: string; continent: string; minLevel: number; maxLevel: number;
  kind: "mob" | "gather" | "skin"; profession?: string; skill?: number;
  mobs: FarmMob[]; zones?: string[]; source: string; sourceLabel: string;
  evidence: "Umbral-Schätzung"; note?: string;
};

const umbral = "https://umbralmarket.com/forever/gold";
export const farmSpots: FarmSpot[] = [
  { id:"westfall-dust-devils", zone:"Westfall", continent:"Östliche Königreiche", minLevel:18, maxLevel:19, kind:"mob", mobs:[
    {name:"Dust Devil",minLevel:18,maxLevel:19,drops:[{item:"Magic Dust",chance:20},{item:"Elemental Air",chance:3.7}]}
  ], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung", note:"Elementar-Farm für Magic Dust und Elemental Air." },
  { id:"badlands-rock-elementals", zone:"Badlands", continent:"Östliche Königreiche", minLevel:37, maxLevel:44, kind:"mob", mobs:[
    {name:"Lesser Rock Elemental",minLevel:37,maxLevel:39,drops:[{item:"Elemental Earth",chance:10},{item:"Deeprock Salt",chance:22.3}]},
    {name:"Rock Elemental",minLevel:39,maxLevel:40,drops:[{item:"Elemental Earth",chance:11.1},{item:"Solid Stone",chance:26.9,quantity:2}]},
    {name:"Greater Rock Elemental",minLevel:42,maxLevel:44,drops:[{item:"Elemental Earth",chance:5.3},{item:"Solid Stone",chance:29.7,quantity:2.5}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung" },
  { id:"ungoro-tar-elementals", zone:"Un'Goro-Krater", continent:"Kalimdor", minLevel:50, maxLevel:55, kind:"mob", mobs:[
    {name:"Tar Lurker",minLevel:52,maxLevel:54,drops:[{item:"Living Essence",chance:2},{item:"Major Healing Potion",chance:2.8}]},
    {name:"Tar Lord",minLevel:53,maxLevel:54,drops:[{item:"Living Essence",chance:1.7}]},
    {name:"Scorching Elemental",minLevel:53,maxLevel:54,drops:[{item:"Heart of Fire",chance:6.9},{item:"Elemental Fire",chance:6.8}]},
    {name:"Living Blaze",minLevel:54,maxLevel:55,drops:[{item:"Heart of Fire",chance:6.7},{item:"Elemental Fire",chance:6.7}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung" },
  { id:"epl-rotting-behemoth", zone:"Östliche Pestländer", continent:"Östliche Königreiche", minLevel:55, maxLevel:56, kind:"mob", mobs:[
    {name:"Rotting Behemoth",minLevel:55,maxLevel:56,drops:[{item:"Recipe: Greater Nature Protection Potion",chance:1.9},{item:"Living Essence",chance:2.3}]},
    {name:"Scourge Warder",minLevel:55,maxLevel:56,drops:[{item:"Essence of Undeath",chance:85.3},{item:"Runecloth",chance:22.9,quantity:1.5}]},
    {name:"Blighted Horror",minLevel:56,maxLevel:57,drops:[{item:"Essence of Water",chance:5.8},{item:"Enchanted Water",chance:55.5,quantity:3}]}
  ], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung", note:"Mehrere Mobs mit unterschiedlichen Essenz- und Stoff-Drops." },
  { id:"felwood-toxic-horror", zone:"Teufelswald", continent:"Kalimdor", minLevel:53, maxLevel:54, kind:"mob", mobs:[
    {name:"Toxic Horror",minLevel:53,maxLevel:54,drops:[{item:"Essence of Water",chance:7.2},{item:"Enchanted Water",chance:48.6,quantity:3}]}
  ], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },
  { id:"silithus-cyclone-warrior", zone:"Silithus", continent:"Kalimdor", minLevel:57, maxLevel:59, kind:"mob", mobs:[
    {name:"Cyclone Warrior",minLevel:57,maxLevel:59,drops:[{item:"Essence of Air",chance:11.2},{item:"Elemental Air",chance:10.4}]}
  ], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },
  { id:"black-lotus", zone:"Mehrere Gebiete", continent:"Kalimdor & Östliche Königreiche", minLevel: herbalismLevel(), maxLevel:300, kind:"gather", profession:"Kräuterkunde", skill:300, mobs:[
    {name:"Black Lotus",minLevel:300,maxLevel:300,drops:[{item:"Black Lotus",chance:100}]}
  ], zones:["Brennende Steppe","Östliche Pestländer","Winterquell","Silithus","Teufelswald"], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung", note:"100 % bezeichnet den Ertrag pro erfolgreichem Node, nicht die Spawnchance." },
  { id:"dreamfoil", zone:"Mehrere Gebiete", continent:"Kalimdor & Östliche Königreiche", minLevel:270, maxLevel:270, kind:"gather", profession:"Kräuterkunde", skill:270, mobs:[
    {name:"Dreamfoil",minLevel:270,maxLevel:270,drops:[{item:"Dreamfoil",chance:100,quantity:2}]}
  ], zones:["Azshara","Östliche Pestländer","Un'Goro-Krater","Teufelswald","Brennende Steppe"], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung", note:"Ertrag pro erfolgreicher Ernte; Spawnroute abhängig von verfügbaren Node-Daten." },
  { id:"elder-shardtooth", zone:"Winterquell", continent:"Kalimdor", minLevel:57, maxLevel:58, kind:"skin", profession:"Kürschnerei", mobs:[
    {name:"Elder Shardtooth",minLevel:57,maxLevel:58,drops:[{item:"Rugged Leather",chance:64.2},{item:"Warbear Leather",chance:20.4}]}
  ], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },
  { id:"diseased-grizzly", zone:"Westliche & Östliche Pestländer", continent:"Östliche Königreiche", minLevel:55, maxLevel:56, kind:"skin", profession:"Kürschnerei", mobs:[
    {name:"Diseased Grizzly",minLevel:55,maxLevel:56,drops:[{item:"Rugged Leather",chance:65.4},{item:"Warbear Leather",chance:18.8}]}
  ], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" }
];

function herbalismLevel(){ return 300; }
