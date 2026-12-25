import { NextRequest, NextResponse } from "next/server";
import { getCarnetSanitaireRows, getActesSanitairesReels } from "@/lib/carnet-sanitaire";
import { construireExportCarnet, type LigneUnique } from "@/lib/carnet-unique";
import { getAuthorizedEmail } from "@/lib/cesam-auth";
export const dynamic = "force-dynamic";
function fmt(d: Date | null): string {
  return d ? new Date(d).toLocaleDateString("fr-FR") : "";
}
function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}
function toCsvRow(r: LigneUnique): string {
  return [
    fmt(r.date), r.animalNational, r.animalNutrav, r.animalNom ?? "",
    r.ordonnance ?? "", r.prescripteur ?? "", r.produit, r.dose,
    r.voie ?? "", r.motif ?? "", r.restrictionLait ?? fmt(r.remiseLait),
    r.restrictionViande ?? fmt(r.remiseViande),
  ].map(csvEscape).join(";");
}
export async function GET(request: NextRequest) {
  if (!await getAuthorizedEmail(request.headers.get("cookie"))) return NextResponse.json({error:"Connexion requise"}, {status:401,headers:{"Cache-Control":"private, no-store"}});
  const { searchParams } = new URL(request.url);
  const order = searchParams.get("order") === "animal" ? "animal" : "chrono";
  const [rows,actes] = await Promise.all([getCarnetSanitaireRows(),getActesSanitairesReels()]);
  const orderedRows=construireExportCarnet(rows,actes,order,searchParams.get("selection")==="1"?searchParams.get("q")??"":undefined);
  const header = [
    "Date", "N° National", "N° Travail", "Nom", "N° ordonnance", "Prescripteur",
    "Produit", "Dose", "Voie", "Motif", "Date remise en vente lait", "Date remise en vente viande",
  ].map(csvEscape).join(";");
  const csv = "\uFEFF" + [header, ...orderedRows.map(toCsvRow)].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="carnet-sanitaire-${order}.csv"`,
      "Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff",
    },
  });
}
