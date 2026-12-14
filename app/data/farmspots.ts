export type FarmDrop = { item: string; chance: number; quantity?: number };
export type FarmMob = { name: string; minLevel: number; maxLevel: number; drops: FarmDrop[] };
export type FarmSpot = {
  id: string; zone: string; continent: string; minLevel: number; maxLevel: number;
  kind: "mob" | "gather" | "skin"; profession?: string; skill?: number;
  mobs: FarmMob[]; zones?: string[]; source: string; sourceLabel: string;
  evidence: "Umbral-Schätzung"; note?: string;
};
export type FarmArea = { id:string; name:string; continent:string; type:"zone"|"dungeon"|"raid"; minLevel?:number; maxLevel?:number; source:string; };
const mapSource = "https://theforeverera.com/en/map/";
export const farmAreas: FarmArea[] = [
  ...[
    ["Durotar","Kalimdor",1,10],["Mulgore","Kalimdor",1,10],["Teldrassil","Kalimdor",1,10],["Darkshore","Kalimdor",10,20],["The Barrens","Kalimdor",10,25],["Stonetalon Mountains","Kalimdor",15,27],["Ashenvale","Kalimdor",18,30],["Thousand Needles","Kalimdor",25,35],["Desolace","Kalimdor",30,40],["Dustwallow Marsh","Kalimdor",35,45],["Feralas","Kalimdor",40,50],["Tanaris","Kalimdor",40,50],["Azshara","Kalimdor",45,55],["Felwood","Kalimdor",48,55],["Un'Goro Crater","Kalimdor",48,55],["Silithus","Kalimdor",55,60],["Winterspring","Kalimdor",55,60],["Mount Hyjal","Kalimdor",60,60],["Moonglade","Kalimdor",0,0],["Shen'dralas","Kalimdor",0,0],
    ["Dun Morogh","Eastern Kingdoms",1,10],["Elwynn Forest","Eastern Kingdoms",1,10],["Tirisfal Glades","Eastern Kingdoms",1,10],["Loch Modan","Eastern Kingdoms",10,20],["Silverpine Forest","Eastern Kingdoms",10,20],["Westfall","Eastern Kingdoms",10,20],["Redridge Mountains","Eastern Kingdoms",15,25],["Duskwood","Eastern Kingdoms",18,30],["Hillsbrad Foothills","Eastern Kingdoms",20,30],["Wetlands","Eastern Kingdoms",20,30],["Alterac Mountains","Eastern Kingdoms",30,40],["Arathi Highlands","Eastern Kingdoms",30,40],["Stranglethorn Vale","Eastern Kingdoms",30,45],["Riverglades","Eastern Kingdoms",33,44],["Badlands","Eastern Kingdoms",35,45],["Swamp of Sorrows","Eastern Kingdoms",35,45],["The Hinterlands","Eastern Kingdoms",40,50],["Searing Gorge","Eastern Kingdoms",43,50],["Blasted Lands","Eastern Kingdoms",45,55],["Burning Steppes","Eastern Kingdoms",50,58],["Western Plaguelands","Eastern Kingdoms",51,58],["Eastern Plaguelands","Eastern Kingdoms",53,60],["Deadwind Pass","Eastern Kingdoms",0,0],
    ["Zephras Isle","Other",1,12],["Gilneas","Other",0,0]
  ].map(([name,continent,min,max])=>({id:"zone-"+String(name).toLowerCase().replace(/[^a-z0-9]+/g,"-"),name:String(name),continent:String(continent),type:"zone" as const,minLevel:Number(min)||undefined,maxLevel:Number(max)||undefined,source:mapSource})),
  ...[
    ["Ragefire Chasm","Kalimdor",13,18],["Wailing Caverns","Kalimdor",17,24],["Blackfathom Deeps","Kalimdor",24,32],["Razorfen Kraul","Kalimdor",29,38],["Razorfen Downs","Kalimdor",37,46],["Zul'Farrak","Kalimdor",44,54],["Maraudon","Kalimdor",46,55],["Alcaz Prison","Kalimdor",48,53],["Blackmaw Hold","Kalimdor",55,60],["Dire Maul","Kalimdor",55,60],["Shaper's Terrace","Kalimdor",58,60],["Hall of Thanes","Eastern Kingdoms",13,18],["Ruins of Lordaeron","Eastern Kingdoms",15,20],["The Deadmines","Eastern Kingdoms",17,26],["Shadowfang Keep","Eastern Kingdoms",22,30],["Excavation Site","Eastern Kingdoms",24,29],["The Stockade","Eastern Kingdoms",24,32],["City of Dalaran","Eastern Kingdoms",28,33],["Gnomeregan","Eastern Kingdoms",29,38],["Scarlet Monastery","Eastern Kingdoms",34,45],["The Drowned City","Eastern Kingdoms",35,40],["Krol'dok Stronghold","Eastern Kingdoms",40,45],["Uldaman","Eastern Kingdoms",41,51],["Temple of Atal'Hakkar","Eastern Kingdoms",50,56],["Blackrock Depths","Eastern Kingdoms",52,60],["Lower Blackrock Spire","Eastern Kingdoms",55,60],["Scholomance","Eastern Kingdoms",58,60],["Stratholme","Eastern Kingdoms",58,60],["Upper Blackrock Spire","Eastern Kingdoms",58,60]
  ].map(([name,continent,min,max])=>({id:"dungeon-"+String(name).toLowerCase().replace(/[^a-z0-9]+/g,"-"),name:String(name),continent:String(continent),type:"dungeon" as const,minLevel:Number(min),maxLevel:Number(max),source:mapSource})),
  ...[["Barrow Deeps","Kalimdor"],["Hyjal Summit","Kalimdor"],["Onyxia's Lair","Kalimdor"]].map(([name,continent])=>({id:"raid-"+String(name).toLowerCase().replace(/[^a-z0-9]+/g,"-"),name:String(name),continent:String(continent),type:"raid" as const,source:mapSource}))
];
const umbral = "https://umbralmarket.com/forever/gold";
export const farmSpots: FarmSpot[] = [
  { id:"redridge-mixed-farm", zone:"Redridge Mountains", continent:"Eastern Kingdoms", minLevel:15, maxLevel:26, kind:"mob", mobs:[
    {name:"Dire Condor",minLevel:18,maxLevel:19,drops:[{item:"Tough Condor Meat",chance:35.1},{item:"Small Egg",chance:66.8}]},
    {name:"Great Goretusk",minLevel:16,maxLevel:17,drops:[{item:"Chunk of Boar Meat",chance:77.2,quantity:1.5},{item:"Goretusk Liver",chance:37.0}]},
    {name:"Shadowhide Darkweaver",minLevel:25,maxLevel:26,drops:[{item:"Wool Cloth",chance:23.9,quantity:1.5},{item:"Aquamarine",chance:2.4}]},
    {name:"Murloc Flesheater",minLevel:18,maxLevel:19,drops:[{item:"Sweet Nectar",chance:15.5},{item:"Slimy Murloc Scale",chance:17.2}]},
    {name:"Blackrock Outrunner",minLevel:20,maxLevel:21,drops:[{item:"Wool Cloth",chance:19.5,quantity:1.5},{item:"Linen Cloth",chance:18.3,quantity:2}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Erweiterter Gebietsvergleich nach den veröffentlichten Umbral-Dropchancen. Solo-Farmspot-Schätzungen; tatsächliche Killrate und Laufwege sind nicht enthalten." },
  { id:"swamp-of-sorrows-mixed-farm", zone:"Swamp of Sorrows", continent:"Eastern Kingdoms", minLevel:34, maxLevel:44, kind:"mob", mobs:[
    {name:"Deathstrike Tarantula",minLevel:40,maxLevel:41,drops:[{item:"Thick Spider's Silk",chance:20.1},{item:"Shadow Silk",chance:9.6}]},
    {name:"Dreaming Whelp",minLevel:35,maxLevel:36,drops:[{item:"Small Flame Sac",chance:10.3},{item:"Wicked Claw",chance:1.0}]},
    {name:"Adolescent Whelp",minLevel:34,maxLevel:35,drops:[{item:"Small Flame Sac",chance:9.0},{item:"Wicked Claw",chance:1.0}]},
    {name:"Monstrous Crawler",minLevel:43,maxLevel:44,drops:[{item:"Tender Crab Meat",chance:37.7}]},
    {name:"Silt Crawler",minLevel:40,maxLevel:41,drops:[{item:"Tender Crab Meat",chance:32.9}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Erweiterter Gebietsvergleich nach veröffentlichten Umbral-Dropchancen." },
  { id:"westfall-dust-devils", zone:"Westfall", continent:"Eastern Kingdoms", minLevel:18, maxLevel:19, kind:"mob", mobs:[{name:"Dust Devil",minLevel:18,maxLevel:19,drops:[{item:"Magic Dust",chance:20},{item:"Elemental Air",chance:3.7}]}], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung", note:"Elementar-Farm für Magic Dust und Elemental Air." },
  { id:"badlands-rock-elementals", zone:"Badlands", continent:"Eastern Kingdoms", minLevel:37, maxLevel:44, kind:"mob", mobs:[{name:"Lesser Rock Elemental",minLevel:37,maxLevel:39,drops:[{item:"Elemental Earth",chance:10},{item:"Deeprock Salt",chance:22.3}]},{name:"Rock Elemental",minLevel:39,maxLevel:40,drops:[{item:"Elemental Earth",chance:11.1},{item:"Solid Stone",chance:26.9,quantity:2}]},{name:"Greater Rock Elemental",minLevel:42,maxLevel:44,drops:[{item:"Elemental Earth",chance:5.3},{item:"Solid Stone",chance:29.7,quantity:2.5}]}], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung" },
  { id:"ungoro-tar-elementals", zone:"Un'Goro Crater", continent:"Kalimdor", minLevel:50, maxLevel:55, kind:"mob", mobs:[{name:"Tar Lurker",minLevel:52,maxLevel:54,drops:[{item:"Living Essence",chance:2},{item:"Major Healing Potion",chance:2.8}]},{name:"Tar Lord",minLevel:53,maxLevel:54,drops:[{item:"Living Essence",chance:1.7}]},{name:"Scorching Elemental",minLevel:53,maxLevel:54,drops:[{item:"Heart of Fire",chance:6.9},{item:"Elemental Fire",chance:6.8}]},{name:"Living Blaze",minLevel:54,maxLevel:55,drops:[{item:"Heart of Fire",chance:6.7},{item:"Elemental Fire",chance:6.7}]}], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung" },
  { id:"epl-rotting-behemoth", zone:"Eastern Plaguelands", continent:"Eastern Kingdoms", minLevel:55, maxLevel:57, kind:"mob", mobs:[{name:"Rotting Behemoth",minLevel:55,maxLevel:56,drops:[{item:"Recipe: Greater Nature Protection Potion",chance:1.9},{item:"Living Essence",chance:2.3}]},{name:"Scourge Warder",minLevel:55,maxLevel:56,drops:[{item:"Essence of Undeath",chance:85.3},{item:"Runecloth",chance:22.9,quantity:1.5}]},{name:"Blighted Horror",minLevel:56,maxLevel:57,drops:[{item:"Essence of Water",chance:5.8},{item:"Enchanted Water",chance:55.5,quantity:3}]}], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },
  { id:"felwood-toxic-horror", zone:"Felwood", continent:"Kalimdor", minLevel:53, maxLevel:54, kind:"mob", mobs:[{name:"Toxic Horror",minLevel:53,maxLevel:54,drops:[{item:"Essence of Water",chance:7.2},{item:"Enchanted Water",chance:48.6,quantity:3}]}], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },
  { id:"silithus-cyclone-warrior", zone:"Silithus", continent:"Kalimdor", minLevel:57, maxLevel:59, kind:"mob", mobs:[{name:"Cyclone Warrior",minLevel:57,maxLevel:59,drops:[{item:"Essence of Air",chance:11.2},{item:"Elemental Air",chance:10.4}]}], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },
  { id:"black-lotus", zone:"Several zones", continent:"Kalimdor & Eastern Kingdoms", minLevel:300, maxLevel:300, kind:"gather", profession:"Herbalism", skill:300, mobs:[{name:"Black Lotus",minLevel:300,maxLevel:300,drops:[{item:"Black Lotus",chance:100}]}], zones:["Burning Steppes","Eastern Plaguelands","Winterspring","Silithus","Felwood"], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung", note:"100% is yield per successful node, not spawn chance." },
  { id:"dreamfoil", zone:"Several zones", continent:"Kalimdor & Eastern Kingdoms", minLevel:270, maxLevel:270, kind:"gather", profession:"Herbalism", skill:270, mobs:[{name:"Dreamfoil",minLevel:270,maxLevel:270,drops:[{item:"Dreamfoil",chance:100,quantity:2}]}], zones:["Azshara","Eastern Plaguelands","Un'Goro Crater","Felwood","Burning Steppes"], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung", note:"Yield per successful herb node; not spawn probability." },
  { id:"elder-shardtooth", zone:"Winterspring", continent:"Kalimdor", minLevel:57, maxLevel:58, kind:"skin", profession:"Skinning", mobs:[{name:"Elder Shardtooth",minLevel:57,maxLevel:58,drops:[{item:"Rugged Leather",chance:64.2},{item:"Warbear Leather",chance:20.4}]}], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },
  { id:"diseased-grizzly", zone:"Western & Eastern Plaguelands", continent:"Eastern Kingdoms", minLevel:55, maxLevel:56, kind:"skin", profession:"Skinning", mobs:[{name:"Diseased Grizzly",minLevel:55,maxLevel:56,drops:[{item:"Rugged Leather",chance:65.4},{item:"Warbear Leather",chance:18.8}]}], source:umbral, sourceLabel:"Umbral Market – Gold Guide", evidence:"Umbral-Schätzung" },

  { id:"redridge-murlocs-condors", zone:"Redridge Mountains", continent:"Eastern Kingdoms", minLevel:15, maxLevel:26, kind:"mob", mobs:[
    {name:"Dire Condor",minLevel:18,maxLevel:19,drops:[{item:"Tough Condor Meat",chance:35.1},{item:"Small Egg",chance:66.8}]},
    {name:"Great Goretusk",minLevel:16,maxLevel:17,drops:[{item:"Chunk of Boar Meat",chance:77.2,quantity:1.5},{item:"Goretusk Liver",chance:37}]},
    {name:"Shadowhide Darkweaver",minLevel:25,maxLevel:26,drops:[{item:"Wool Cloth",chance:23.9,quantity:1.5},{item:"Aquamarine",chance:2.4}]},
    {name:"Murloc Flesheater",minLevel:18,maxLevel:19,drops:[{item:"Sweet Nectar",chance:15.5},{item:"Murloc Eye",chance:36.3}]},
    {name:"Murloc Tidecaller",minLevel:19,maxLevel:20,drops:[{item:"Murloc Eye",chance:37.6},{item:"Slimy Murloc Scale",chance:18.1}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Mehrere verkäufliche Drops laut Umbral-Auswertung." },
  { id:"arathi-elemental-exiles", zone:"Arathi Highlands", continent:"Eastern Kingdoms", minLevel:32, maxLevel:39, kind:"mob", mobs:[
    {name:"Thundering Exile",minLevel:38,maxLevel:39,drops:[{item:"Elemental Air",chance:26.4},{item:"Thundering Charm",chance:50}]},
    {name:"Cresting Exile",minLevel:38,maxLevel:39,drops:[{item:"Cresting Charm",chance:50.1},{item:"Enchanted Water",chance:58.2,quantity:3}]},
    {name:"Burning Exile",minLevel:38,maxLevel:39,drops:[{item:"Elemental Fire",chance:15.9},{item:"Burning Charm",chance:47}]},
    {name:"Rumbling Exile",minLevel:38,maxLevel:39,drops:[{item:"Elemental Earth",chance:11.1},{item:"Deeprock Salt",chance:22.6}]},
    {name:"Plains Creeper",minLevel:32,maxLevel:33,drops:[{item:"Spider's Silk",chance:18.8},{item:"Thick Spider's Silk",chance:10.6}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Elementar-Exiles für Elementar-Essenzen und Charms." },
  { id:"dustwallow-searing-hatchlings", zone:"Dustwallow Marsh", continent:"Kalimdor", minLevel:35, maxLevel:45, kind:"mob", mobs:[
    {name:"Searing Hatchling",minLevel:41,maxLevel:42,drops:[{item:"Small Flame Sac",chance:13.2},{item:"Wicked Claw",chance:2}]},
    {name:"Searing Whelp",minLevel:42,maxLevel:43,drops:[{item:"Small Flame Sac",chance:12.9},{item:"Wicked Claw",chance:2.8}]},
    {name:"Bloodfen Screecher",minLevel:36,maxLevel:37,drops:[{item:"Raptor Flesh",chance:52.3},{item:"Raptor Hide",chance:53.3}]},
    {name:"Bloodfen Raptor",minLevel:35,maxLevel:36,drops:[{item:"Raptor Flesh",chance:51.5},{item:"Raptor Hide",chance:52.7}]},
    {name:"Bloodfen Lashtail",minLevel:40,maxLevel:41,drops:[{item:"Raptor Flesh",chance:49.9},{item:"Raptor Hide",chance:51.1}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Searing-Whelps für Small Flame Sac; Raptoren für Fleisch und Häute." },
  { id:"swamp-sorrows-spiders-whelps", zone:"Swamp of Sorrows", continent:"Eastern Kingdoms", minLevel:35, maxLevel:45, kind:"mob", mobs:[
    {name:"Deathstrike Tarantula",minLevel:40,maxLevel:41,drops:[{item:"Thick Spider's Silk",chance:20.1},{item:"Shadow Silk",chance:9.6}]},
    {name:"Swampwalker",minLevel:38,maxLevel:39,drops:[{item:"Formula: Enchant Gloves - Advanced Herbalism",chance:2.1},{item:"Wintersbite",chance:2.1}]},
    {name:"Dreaming Whelp",minLevel:35,maxLevel:36,drops:[{item:"Small Flame Sac",chance:10.3},{item:"Wicked Claw",chance:1}]},
    {name:"Tangled Horror",minLevel:40,maxLevel:41,drops:[{item:"Formula: Enchant Gloves - Advanced Herbalism",chance:1.8},{item:"Wintersbite",chance:1.9}]},
    {name:"Monstrous Crawler",minLevel:43,maxLevel:44,drops:[{item:"Tender Crab Meat",chance:37.7,quantity:2}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Farm für Spinnenseide, Wintersbite, Flammensäcke und Verzauberungsformeln." },
  { id:"tanaris-vortex-wastewander", zone:"Tanaris", continent:"Kalimdor", minLevel:40, maxLevel:50, kind:"mob", mobs:[
    {name:"Gusting Vortex",minLevel:43,maxLevel:45,drops:[{item:"Breath of Wind",chance:83.8},{item:"Elemental Air",chance:15.8}]},
    {name:"Wastewander Assassin",minLevel:44,maxLevel:45,drops:[{item:"Mageweave Cloth",chance:24.5,quantity:1.5},{item:"Pattern: Tough Scorpid Helm",chance:6.2}]},
    {name:"Wastewander Rogue",minLevel:43,maxLevel:44,drops:[{item:"Mageweave Cloth",chance:23.9,quantity:1.5},{item:"Pattern: Tough Scorpid Leggings",chance:6.3}]},
    {name:"Rabid Blisterpaw",minLevel:47,maxLevel:48,drops:[{item:"Mystery Meat",chance:44.4},{item:"Red Wolf Meat",chance:42.5}]},
    {name:"Blisterpaw Hyena",minLevel:44,maxLevel:45,drops:[{item:"Mystery Meat",chance:43.8},{item:"Red Wolf Meat",chance:44.4}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Gusting Vortex für Breath of Wind und Elemental Air; Wastewander für Mageweave Cloth und Rezepte." },
  { id:"searing-gorge-elementals-spiders", zone:"Searing Gorge", continent:"Eastern Kingdoms", minLevel:45, maxLevel:50, kind:"mob", mobs:[
    {name:"Greater Lava Spider",minLevel:47,maxLevel:49,drops:[{item:"Ironweb Spider Silk",chance:8.8},{item:"Thick Spider's Silk",chance:23.1}]},
    {name:"Searing Lava Spider",minLevel:45,maxLevel:47,drops:[{item:"Ironweb Spider Silk",chance:6.8},{item:"Thick Spider's Silk",chance:23.2}]},
    {name:"Inferno Elemental",minLevel:47,maxLevel:49,drops:[{item:"Heart of Fire",chance:7.1},{item:"Elemental Fire",chance:8.5}]},
    {name:"Blazing Elemental",minLevel:45,maxLevel:47,drops:[{item:"Heart of Fire",chance:5.9},{item:"Elemental Fire",chance:8.8}]},
    {name:"Magma Elemental",minLevel:46,maxLevel:48,drops:[{item:"Heart of Fire",chance:4.7},{item:"Elemental Fire",chance:8.1}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Farm für Spinnenseide oder Elementar-Feuer." }
  ,
  { id:"durotar-boars-scorpids", zone:"Durotar", continent:"Kalimdor", minLevel:5, maxLevel:11, kind:"mob", mobs:[
    {name:"Elder Mottled Boar",minLevel:8,maxLevel:9,drops:[{item:"Chunk of Boar Meat",chance:82.4,quantity:1.5},{item:"Malachite",chance:1.3}]},
    {name:"Dire Mottled Boar",minLevel:6,maxLevel:7,drops:[{item:"Chunk of Boar Meat",chance:97.7},{item:"Malachite",chance:1.3}]},
    {name:"Dreadmaw Crocolisk",minLevel:9,maxLevel:11,drops:[{item:"Crocolisk Meat",chance:41.4},{item:"Tigerseye",chance:0.5}]},
    {name:"Clattering Scorpid",minLevel:5,maxLevel:6,drops:[{item:"Scorpid Stinger",chance:71.7},{item:"Copper Ore",chance:0.7}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Frühe Farmroute für Fleisch, Stacheln und gelegentliche Erze." },
  { id:"teldrassil-owls-furbolgs", zone:"Teldrassil", continent:"Kalimdor", minLevel:5, maxLevel:8, kind:"mob", mobs:[
    {name:"Strigid Screecher",minLevel:7,maxLevel:8,drops:[{item:"Small Egg",chance:59.3,quantity:1.5},{item:"Leg Meat",chance:7.4}]},
    {name:"Strigid Owl",minLevel:5,maxLevel:6,drops:[{item:"Small Egg",chance:57.7,quantity:1.5},{item:"Leg Meat",chance:8.2}]},
    {name:"Gnarlpine Defender",minLevel:7,maxLevel:8,drops:[{item:"Linen Cloth",chance:29.1,quantity:1.5},{item:"Shiny Red Apple",chance:8,quantity:2}]},
    {name:"Webwood Venomfang",minLevel:7,maxLevel:8,drops:[{item:"Small Spider Leg",chance:63.7,quantity:1.5},{item:"Tigerseye",chance:0.5}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Eier, Leinenstoff und Kochzutaten im Startgebiet." },
  { id:"loch-modan-boars-buzzards", zone:"Loch Modan", continent:"Eastern Kingdoms", minLevel:10, maxLevel:19, kind:"mob", mobs:[
    {name:"Mountain Buzzard",minLevel:15,maxLevel:16,drops:[{item:"Small Egg",chance:70.7},{item:"Copper Ore",chance:0.7}]},
    {name:"Mangy Mountain Boar",minLevel:14,maxLevel:15,drops:[{item:"Chunk of Boar Meat",chance:81.9,quantity:1.5},{item:"Boar Ribs",chance:30.7}]},
    {name:"Elder Mountain Boar",minLevel:16,maxLevel:17,drops:[{item:"Chunk of Boar Meat",chance:78,quantity:1.5},{item:"Boar Ribs",chance:33.7}]},
    {name:"Dark Iron Insurgent",minLevel:18,maxLevel:19,drops:[{item:"Wool Cloth",chance:20.5,quantity:1.5},{item:"Linen Cloth",chance:19,quantity:2}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Fleisch, Eier und Stoffe; auch als frühe Kürschner-Route interessant." },
  { id:"silverpine-worgs-frenzies", zone:"Silverpine Forest", continent:"Eastern Kingdoms", minLevel:10, maxLevel:17, kind:"mob", mobs:[
    {name:"Lake Frenzy",minLevel:15,maxLevel:16,drops:[{item:"Soft Frenzy Flesh",chance:51.9},{item:"Stranglekelp",chance:0.6}]},
    {name:"Reef Frenzy",minLevel:14,maxLevel:15,drops:[{item:"Soft Frenzy Flesh",chance:45.5},{item:"Stranglekelp",chance:2.6,quantity:5}]},
    {name:"Bloodsnout Worg",minLevel:16,maxLevel:17,drops:[{item:"Stringy Wolf Meat",chance:81.7,quantity:1.5},{item:"Discolored Worg Heart",chance:46.4}]},
    {name:"Worg",minLevel:10,maxLevel:11,drops:[{item:"Stringy Wolf Meat",chance:87.1},{item:"Discolored Worg Heart",chance:38.9}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Fleisch und Worgherzen; einzelne Wassermobs liefern zusätzlich Stranglekelp." },
  { id:"thousand-needles-elementals", zone:"Thousand Needles", continent:"Kalimdor", minLevel:27, maxLevel:34, kind:"mob", mobs:[
    {name:"Swirling Vortex",minLevel:33,maxLevel:34,drops:[{item:"Elemental Air",chance:80},{item:"Jade",chance:1.5}]},
    {name:"Thundering Boulderkin",minLevel:28,maxLevel:29,drops:[{item:"Elemental Earth",chance:5.7,quantity:2},{item:"Heavy Stone",chance:26.7,quantity:1.5}]},
    {name:"Scalding Elemental",minLevel:28,maxLevel:29,drops:[{item:"Bubbling Water",chance:88.2,quantity:2},{item:"Elemental Water",chance:11.5}]},
    {name:"Boiling Elemental",minLevel:27,maxLevel:28,drops:[{item:"Bubbling Water",chance:88.8,quantity:2},{item:"Elemental Water",chance:9.9}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Elementar-Farm für Luft, Erde und Wasser." }

  ,
  { id:"azshara-legashi-spiders", zone:"Azshara", continent:"Kalimdor", minLevel:47, maxLevel:53, kind:"mob", mobs:[
    {name:"Legashi Rogue",minLevel:51,maxLevel:53,drops:[{item:"Felcloth",chance:5,quantity:2},{item:"Formula: Enchant Gloves - Greater Agility",chance:0.9}]},
    {name:"Legashi Satyr",minLevel:51,maxLevel:52,drops:[{item:"Felcloth",chance:3.8},{item:"Runecloth",chance:24.7,quantity:1.5}]},
    {name:"Legashi Hellcaller",minLevel:52,maxLevel:53,drops:[{item:"Felcloth",chance:3.8},{item:"Runecloth",chance:24.4,quantity:1.5}]},
    {name:"Timberweb Recluse",minLevel:47,maxLevel:48,drops:[{item:"Ironweb Spider Silk",chance:7.3,quantity:5},{item:"Thick Spider's Silk",chance:23.3}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Felcloth, Spinnenseide und seltene Verzauberungsformeln. Die Quelle weist für diese Zone zusätzlich mehrere Kräuterknoten aus." },
  { id:"feralas-sea-elementals-longtooth", zone:"Feralas", continent:"Kalimdor", minLevel:40, maxLevel:49, kind:"mob", mobs:[
    {name:"Sea Elemental",minLevel:48,maxLevel:49,drops:[{item:"Enchanted Water",chance:57.4,quantity:3},{item:"Elemental Water",chance:10.2}]},
    {name:"Sea Spray",minLevel:47,maxLevel:48,drops:[{item:"Enchanted Water",chance:57.9,quantity:3},{item:"Elemental Water",chance:8.1}]},
    {name:"Longtooth Runner",minLevel:40,maxLevel:41,drops:[{item:"Red Wolf Meat",chance:53.9},{item:"Tender Wolf Meat",chance:39.6}]},
    {name:"Rabid Longtooth",minLevel:47,maxLevel:48,drops:[{item:"Red Wolf Meat",chance:51.2},{item:"Tender Wolf Meat",chance:48.1}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Wasser-Elementare für Enchanted Water und Elemental Water; Longtooths liefern Kochzutaten." },
  { id:"winterspring-winterfall-timbermaw", zone:"Winterspring", continent:"Kalimdor", minLevel:52, maxLevel:60, kind:"mob", mobs:[
    {name:"Timbermaw Mystic",minLevel:52,maxLevel:54,drops:[{item:"Libram of Voracity",chance:0.5},{item:"Runecloth",chance:26.1,quantity:1.5}]},
    {name:"Winterfall Ursa",minLevel:57,maxLevel:58,drops:[{item:"Runecloth",chance:34.1,quantity:2},{item:"Pattern: Frostsaber Tunic",chance:2}]},
    {name:"Winterfall Shaman",minLevel:56,maxLevel:57,drops:[{item:"Runecloth",chance:34.1,quantity:2},{item:"Winterfall Firewater",chance:4.6}]},
    {name:"Winterfall Den Watcher",minLevel:55,maxLevel:56,drops:[{item:"Winterfall Firewater",chance:4.6},{item:"Pattern: Frostsaber Leggings",chance:3.8}]}
  ], source:"https://umbralmarket.com/forever/gold/farming-spots", sourceLabel:"Umbral Market – Farmspots", evidence:"Umbral-Schätzung", note:"Winterfall-Mobs für Runecloth, Winterfall Firewater und seltene Rezepte. Die Dropchancen sind Umbral-Schätzungen." }


];
