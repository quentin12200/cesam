import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { aliasColles } from "@/lib/ordonnance-collage-pharmacie";
import { propositionOrdonnance } from "@/lib/ordonnance-catalogue";

export const dynamic = "force-dynamic";

export async function GET() {
  const produits = await prisma.medicament.findMany({
    where: { actif: true },
    orderBy: { nom: "asc" },
    select: {
      id: true, nom: true, dci: true, categorie: true, voie: true, uniteDosage: true,
      temporaire: true, ordonnanceMedicaments: {
        where: { evidenceJson: { contains: '"collagePharmacie"' }, ordonnance: { statut: { not: "ARCHIVE" } } },
        select: { evidenceJson: true },
      }, aliasesVocaux: { select: { alias: true, transcription: true } }, conditionnements: {
        where: { actif: true }, select: { quantiteFlacon: true, uniteFlacon: true, doses: true },
      },
    },
  });
  return NextResponse.json(produits.map(({ conditionnements, aliasesVocaux, ordonnanceMedicaments, ...produit }) => ({
    ...produit,
    aliases: [...aliasesVocaux.flatMap(({ alias, transcription }) => [alias, transcription]), ...aliasColles(ordonnanceMedicaments)],
    dosagePourKg: null, delaiAttenteViandeJ: null, delaiAttenteLaitJ: null, preconisations: [],
    ...propositionOrdonnance({ ...produit, formats: conditionnements }),
  })));
}
