export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getReproductionListData } from "@/lib/reproduction-list-data";

export async function GET(request: Request) {
  const data = await getReproductionListData();
  if (new URL(request.url).searchParams.get("resume") === "echos") {
    return NextResponse.json({ count: data.vaches.filter((vache) => vache.aEchographier).length });
  }
  return NextResponse.json(data);
}
