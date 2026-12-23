import { NextResponse } from "next/server";
import { getReproductionListData } from "@/lib/reproduction-list-data";
export const dynamic = "force-dynamic";
export async function GET(request:Request){
 const result=await getReproductionListData();
 if(new URL(request.url).searchParams.get("resume")==="echos")return NextResponse.json({count:result.vaches.filter(v=>v.aEchographier).length});
 return NextResponse.json(result);
}
