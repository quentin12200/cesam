import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { variantesNumeroOrdonnance } from "@/lib/ordonnance-collage";
import { lireLignesCatalogue } from "@/lib/ordonnance-catalogue";
import { logAction } from "@/lib/action-log";

export async function GET() {
  const ordonnances = await prisma.ordonnance.findMany({
    orderBy: { date: "desc" },
    take: 100,
  });
  return NextResponse.json(ordonnances);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const {
    date, numero, veterinaireNom, medicamentNom, medicaments,
    dose, uniteDosage, voie, frequence, dureeJours, motif, animaux, notes, photoUrl,
    delaiAttenteViandeJ, delaiAttenteLaitJ, precautions, rappels,
  } = body;

  if (body.lignesCatalogue !== undefined) {
    const lignes = lireLignesCatalogue(body.lignesCatalogue);
    if (!lignes?.length) return NextResponse.json({ error: "Choisis au moins un médicament de la pharmacie." }, { status: 400 });
    const cle = typeof numero === "string" ? numero.trim() || null : null;
    const jour = typeof date === "string" ? new Date(date) : null;
    if (!jour || Number.isNaN(jour.getTime())) return NextResponse.json({ error: "Date d’ordonnance invalide." }, { status: 400 });
    try {
      const sauvegardee = await prisma.$transaction(async (tx) => {
        if (cle && await tx.ordonnance.findFirst({ where: { numero: { in: variantesNumeroOrdonnance(cle) } }, select: { id: true } })) return null;
        const produits = await tx.medicament.findMany({
          where: { actif: true, id: { in: lignes.map((l) => l.medicamentId) } }, select: { id: true, nom: true },
        });
        if (produits.length !== lignes.length) throw new Error("Catalogue modifié");
        const nom = (id: string) => produits.find((p) => p.id === id)!.nom;
        const premiere = lignes[0];
        return tx.ordonnance.create({ data: {
          date: jour, numero: cle,
          veterinaireNom: typeof veterinaireNom === "string" ? veterinaireNom.trim() || null : null,
          medicamentId: premiere.medicamentId, medicamentNom: nom(premiere.medicamentId),
          voie: premiere.voieExtraite, conditionnement: premiere.conditionnement,
          medicaments: { create: lignes.map((ligne) => ({
            ...ligne, nomExtrait: nom(ligne.medicamentId), statutCorrespondance: "matched",
          })) },
        } });
      });
      if (!sauvegardee) return NextResponse.json({ error: "Ce numéro existe déjà. Ouvre cette ordonnance pour la compléter." }, { status: 409 });
      try {
        await logAction("CREATE_ORDONNANCE", "Ordonnance créée", { op: "delete", model: "ordonnance", id: sauvegardee.id });
      } catch {}
      return NextResponse.json(sauvegardee, { status: 201 });
    } catch {
      return NextResponse.json({ error: "Enregistrement impossible. Vérifie que les médicaments sont encore dans la pharmacie." }, { status: 400 });
    }
  }

  const noms = Array.isArray(medicaments) ? medicaments.map((item: unknown) => typeof item === "string" ? item.trim() : "").filter(Boolean) : [];
  const nomsUniques = [...new Set(noms.map((nom: string) => nom.toLocaleUpperCase("fr-FR")))];
  if (nomsUniques.length > 0) {
    const catalogue = await prisma.medicament.findMany({ select: { id: true, nom: true } });
    const introuvables = nomsUniques.filter((nom) => !catalogue.some((item) => item.nom.toLocaleUpperCase("fr-FR") === nom));
    if (introuvables.length) return NextResponse.json({ error: "Médicament(s) absent(s) du catalogue : " + introuvables.join(", ") }, { status: 400 });
  }
  const trimmedNumero = numero?.trim() || null;

  if (trimmedNumero) {
    const existante = await prisma.ordonnance.findFirst({ where: { numero: trimmedNumero } });
    if (existante) {
      const updated = await prisma.ordonnance.update({
        where: { id: existante.id },
        data: {
          photoUrl: photoUrl ?? existante.photoUrl,
          frequence: existante.frequence ?? frequence?.trim() ?? null,
          delaiAttenteViandeJ: existante.delaiAttenteViandeJ ?? (delaiAttenteViandeJ != null ? Number(delaiAttenteViandeJ) : null),
          delaiAttenteLaitJ: existante.delaiAttenteLaitJ ?? (delaiAttenteLaitJ != null ? Number(delaiAttenteLaitJ) : null),
          precautions: existante.precautions ?? precautions?.trim() ?? null,
          rappels: existante.rappels ?? rappels?.trim() ?? null,
        },
      });
      if (nomsUniques.length) {
        const catalogue = await prisma.medicament.findMany({ select: { id: true, nom: true } });
        for (const nom of nomsUniques) {
          const item = catalogue.find((m) => m.nom.toLocaleUpperCase("fr-FR") === nom);
          if (item) {
            const deja = await prisma.ordonnanceMedicament.findFirst({ where: { ordonnanceId: existante.id, medicamentId: item.id } });
            if (!deja) await prisma.ordonnanceMedicament.create({ data: { ordonnanceId: existante.id, medicamentId: item.id, nomExtrait: item.nom, statutCorrespondance: "matched" } });
          }
        }
      }
      return NextResponse.json({ ...updated, _reused: true }, { status: 200 });
    }
  }

  const ordonnance = await prisma.ordonnance.create({
    data: {
      date: date ? new Date(date) : new Date(),
      numero: trimmedNumero,
      veterinaireNom: veterinaireNom?.trim() || null,
      medicamentNom: medicamentNom?.trim() ?? "",
      dose: dose != null ? Number(dose) : null,
      uniteDosage: uniteDosage?.trim() || null,
      voie: voie?.trim() || null,
      frequence: frequence?.trim() || null,
      dureeJours: dureeJours != null ? Number(dureeJours) : null,
      motif: motif?.trim() || null,
      animaux: animaux?.trim() || null,
      notes: notes?.trim() || null,
      photoUrl: photoUrl ?? null,
      delaiAttenteViandeJ: delaiAttenteViandeJ != null ? Number(delaiAttenteViandeJ) : null,
      delaiAttenteLaitJ: delaiAttenteLaitJ != null ? Number(delaiAttenteLaitJ) : null,
      precautions: precautions?.trim() || null,
      rappels: rappels?.trim() || null,
    },
  });

  if (nomsUniques.length) {
    const catalogue = await prisma.medicament.findMany({ select: { id: true, nom: true } });
    await prisma.ordonnanceMedicament.createMany({ data: nomsUniques.map((nom) => {
      const item = catalogue.find((m) => m.nom.toLocaleUpperCase("fr-FR") === nom)!;
      return { ordonnanceId: ordonnance.id, medicamentId: item.id, nomExtrait: item.nom, statutCorrespondance: "matched" };
    }) });
  }

  const desc = `Ordonnance ${ordonnance.medicamentNom || ''} créée`;
  let undoId = "";
  try {
    undoId = await logAction("CREATE_ORDONNANCE", desc, { op: "delete", model: "ordonnance", id: ordonnance.id });
  } catch {}

  return NextResponse.json({ ...ordonnance, _undoId: undoId, _undoDesc: desc, _reused: false }, { status: 201 });
}
