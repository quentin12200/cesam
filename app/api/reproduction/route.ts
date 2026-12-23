export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getReproductionListData } from "@/lib/reproduction-list-data";

export async function GET() {
  return NextResponse.json(await getReproductionListData());
}
