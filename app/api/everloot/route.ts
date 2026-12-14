import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 600;

type DropRate = {
  sourceNpcId:number;
  sourceObjectId:number;
  itemId:number;
  kills:number;
  drops:number;
  rate:number;
  rateLow:number;
  rateHigh:number;
  settled:boolean;
  reporters:number;
  tier:string;
  sourceName:string;
  sourceNameTier:string;
};

export async function GET() {
  try {
    const first = await fetch("https://everloot.app/api/rollups/drops?limit=500", {
      headers:{Accept:"application/json"},
      next:{revalidate:600}
    });
    if(!first.ok) throw new Error("Everloot HTTP "+first.status);
    const initial = await first.json();
    if(initial.unreachable) {
      return NextResponse.json({available:false,unreachable:true,dataAsOf:initial.dataAsOf||null,rates:[],attribution:initial.attribution||null});
    }
    const rates:DropRate[] = Array.isArray(initial.rates) ? initial.rates : [];
    let next: string|null = typeof initial.next==="string" ? initial.next : null;
    let pages=1;
    while(next && pages<4) {
      const url=new URL(next);
      if(url.origin!=="https://everloot.app") break;
      const response=await fetch(url.toString(),{headers:{Accept:"application/json"},next:{revalidate:600}});
      if(!response.ok) break;
      const page=await response.json();
      if(Array.isArray(page.rates)) rates.push(...page.rates);
      next=typeof page.next==="string"?page.next:null;
      pages++;
    }
    return NextResponse.json({
      available:true,
      unreachable:false,
      dataAsOf:initial.dataAsOf||null,
      generatedAt:initial.generatedAt||null,
      totalRates:initial.totalRates??rates.length,
      loadedRates:rates.length,
      rates,
      attribution:initial.attribution||null,
      hasMore:!!next
    });
  } catch(error) {
    return NextResponse.json({
      available:false,
      unreachable:true,
      error:error instanceof Error?error.message:"Everloot-Daten nicht erreichbar",
      rates:[]
    },{status:502});
  }
}
