import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { propositionOrdonnance } from "@/lib/ordonnance-catalogue";

export const dynamic = "force-dynamic";

export async function GET() {
  const produits = await prisma.medicament.findMany({
    where: { actif: true },
    orderBy: { nom: "asc" },
    select: {
      id: true, nom: true, dci: true, categorie: true, voie: true, uniteDosage: true,
      temporaire: true, conditionnements: {
        where: { actif: true }, select: { quantiteFlacon: true, uniteFlacon: true, doses: true },
      },
    },
  });
  return NextResponse.json(produits.map(({ conditionnements, ...produit }) => ({
    ...produit,
    dosagePourKg: null, delaiAttenteViandeJ: null, delaiAttenteLaitJ: null, preconisations: [],
    ...propositionOrdonnance({ ...produit, formats: conditionnements }),
  })));
}
