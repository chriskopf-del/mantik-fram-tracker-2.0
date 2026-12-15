import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 3600;

type Bucket = {
  kills?: number;
  lootable?: number;
  opened?: number;
  items?: Record<string, { drops?: number; qty?: number; min?: number; max?: number }>;
};
type SharedMob = {
  name?: string;
  minLevel?: number;
  maxLevel?: number;
  maps?: Record<string, number>;
  spots?: Record<string, Record<string, number>>;
  buckets?: Record<string, Bucket>;
  skins?: { skinned?: number; items?: Record<string, { drops?: number; qty?: number }> };
};
type SharedData = {
  built?: number;
  attribution?: string;
  license?: string;
  mobs?: Record<string, SharedMob>;
};

export async function GET() {
  try {
    const response = await fetch("https://raw.githubusercontent.com/valcheffnet/DropTables/main/data/shared.json", {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 }
    });
    if (!response.ok) throw new Error("Forever Drop Tables HTTP " + response.status);
    const data = await response.json() as SharedData;
    const mobs = Object.entries(data.mobs || {}).map(([npcId, mob]) => {
      const buckets = Object.values(mob.buckets || {});
      const kills = buckets.reduce((sum, bucket) => sum + (bucket.kills || 0), 0);
      const lootable = buckets.reduce((sum, bucket) => sum + (bucket.lootable || 0), 0);
      const opened = buckets.reduce((sum, bucket) => sum + (bucket.opened || 0), 0);
      const totals = new Map<string, { drops: number; qty: number }>();
      for (const bucket of buckets) {
        for (const [itemId, item] of Object.entries(bucket.items || {})) {
          const old = totals.get(itemId) || { drops: 0, qty: 0 };
          old.drops += item.drops || 0;
          old.qty += item.qty || 0;
          totals.set(itemId, old);
        }
      }
      const drops = [...totals.entries()].map(([itemId, count]) => ({
        itemId: Number(itemId),
        drops: count.drops,
        quantity: count.qty,
        chance: kills > 0 && opened > 0 ? (lootable / kills) * (count.drops / opened) * 100 : 0
      })).filter(drop => drop.chance > 0).sort((a, b) => b.chance - a.chance);
      const positions = Object.entries(mob.spots || {}).flatMap(([mapId, cells]) =>
        Object.entries(cells).map(([cell, count]) => ({
          mapId: Number(mapId),
          cell: Number(cell),
          count: Number(count),
          x: (Math.floor(Number(cell) / 50) + 0.5) / 50,
          y: (Number(cell) % 50 + 0.5) / 50
        }))
      ).sort((a, b) => b.count - a.count).slice(0, 40);
      return {
        npcId: Number(npcId),
        name: mob.name || "Unbekannter Mob",
        minLevel: mob.minLevel || 0,
        maxLevel: mob.maxLevel || 0,
        kills,
        lootable,
        opened,
        maps: mob.maps || {},
        positions,
        drops
      };
    }).filter(mob => mob.kills > 0).sort((a, b) => b.kills - a.kills);

    return NextResponse.json({
      available: true,
      built: data.built || null,
      mobCount: mobs.length,
      attribution: data.attribution || "Forever Drop Tables contributors, https://github.com/valcheffnet/DropTables",
      license: data.license || "CC-BY-SA-4.0",
      mobs
    });
  } catch (error) {
    return NextResponse.json({
      available: false,
      error: error instanceof Error ? error.message : "Drop-Daten konnten nicht geladen werden",
      mobs: []
    }, { status: 502 });
  }
}
