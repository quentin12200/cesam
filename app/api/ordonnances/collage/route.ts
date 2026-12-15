import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { variantesNumeroOrdonnance } from "@/lib/ordonnance-collage";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const numero = request.nextUrl.searchParams.get("numero")?.trim();
  if (!numero || numero.length > 100) return NextResponse.json({ error: "Numéro d’ordonnance invalide." }, { status: 400 });
  const resultats = await prisma.ordonnance.findMany({
    where: { numero: { in: variantesNumeroOrdonnance(numero) } },
    orderBy: { createdAt: "asc" },
    take: 2,
    select: {
      id: true, numero: true, date: true, statut: true, medicamentId: true, medicamentNom: true,
      medicaments: { select: { medicamentId: true, nomExtrait: true } },
    },
  });
  if (resultats.length > 1) return NextResponse.json({ error: "Plusieurs ordonnances portent ce numéro. Ouvre la bonne ordonnance avant de la compléter." }, { status: 409 });
  return NextResponse.json({ existante: resultats[0] ?? null });
}
