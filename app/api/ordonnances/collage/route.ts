import { NextRequest, NextResponse } from "next/server";
import { ageMinimalColle, aliasColles, conserverCollagePharmacie, suggestionNasalgen } from "@/lib/ordonnance-collage-pharmacie";
import { prisma } from "@/lib/prisma";
import { SOURCE_CONSIGNES_COLLEES, cleProduitColle, conditionnementColle, conserverContactOrdonnance, lireOrdonnanceCollee, variantesNumeroOrdonnance } from "@/lib/ordonnance-collage";

import { correspondancesPharmacieCollage, normaliserVoiesCollage, siteVoieCollee } from "@/lib/ordonnance-collage-reperes";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const numero = request.nextUrl.searchParams.get("numero")?.trim();
  if (!numero || numero.length > 100) return NextResponse.json({ error: "Numéro d’ordonnance invalide." }, { status: 400 });
  const resultats = await prisma.ordonnance.findMany({
    where: { numero: { in: variantesNumeroOrdonnance(numero) } },
    orderBy: { createdAt: "asc" },
    take: 2,
    select: {
      id: true, numero: true, date: true, statut: true, veterinaireNom: true, medicamentId: true, medicamentNom: true,
      medicaments: { select: { medicamentId: true, nomExtrait: true } },
    },
  });
  if (resultats.length > 1) return NextResponse.json({ error: "Plusieurs ordonnances portent ce numéro. Ouvre la bonne ordonnance avant de la compléter." }, { status: 409 });
  return NextResponse.json({ existante: resultats[0] ?? null });
}

class CollageRefuse extends Error {}

// Un seul commit : aucun produit provisoire ne survit à un échec d'enregistrement.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { texte?: unknown; choix?: unknown; laisserQuantitesVides?: unknown; existanteId?: unknown; agesRetenus?: unknown; aliasConfirmes?: unknown };
    if (typeof body.texte !== "string" || !Array.isArray(body.choix)) throw new CollageRefuse("Le bloc de texte ou les liens de pharmacie sont invalides.");
    let ordonnance;
    try { ordonnance = lireOrdonnanceCollee(body.texte); }
    catch (e) { throw new CollageRefuse(e instanceof Error ? e.message : "Texte non reconnu."); }
    const choix: unknown[] = body.choix;
    const agesRetenus: unknown[] = Array.isArray(body.agesRetenus) ? body.agesRetenus : [];
    const aliasConfirmes: unknown[] = Array.isArray(body.aliasConfirmes) ? body.aliasConfirmes : [];
    if (choix.length !== ordonnance.produits.length) throw new CollageRefuse("Vérifie tous les liens avant d’enregistrer.");
    const hasUnknown = ordonnance.produits.some((p) => !p.quantite);
    if (hasUnknown && body.laisserQuantitesVides !== true) throw new CollageRefuse("Confirme que les quantités manquantes doivent rester vides.");
    if (ordonnance.produits.some((p) => p.quantite && !p.presentation)) throw new CollageRefuse("Une quantité délivrée doit être rattachée à une présentation.");

    const résultat = await prisma.$transaction(async (tx) => {
      const connues = await tx.ordonnance.findMany({
        where: { numero: { in: variantesNumeroOrdonnance(ordonnance.numero) } },
        include: { medicaments: true }, take: 2,
      });
      const existante = connues[0];
      if (connues.length > 1 || (existante?.id ?? null) !== (body.existanteId ?? null)
          || (existante && (existante.statut === "ARCHIVE" || existante.date.toISOString().slice(0, 10) !== ordonnance.date))) {
        throw new CollageRefuse("L’ordonnance a changé ou son numéro est ambigu. Refais l’aperçu.");
      }
      if (existante && existante.medicaments.length === 0 && existante.medicamentNom.trim()) {
        throw new CollageRefuse("Cette ordonnance contient un ancien médicament non relié. Complète d’abord sa fiche avec « Modifier », puis relance le collage.");
      }

      const catalogue = (await tx.medicament.findMany({ select: {
        id: true, nom: true, actif: true, temporaire: true,
        ordonnanceMedicaments: {
          where: { evidenceJson: { contains: '"collagePharmacie"' }, ordonnance: { statut: { not: "ARCHIVE" } } },
          select: { evidenceJson: true },
        },
        aliasesVocaux: { select: { alias: true, transcription: true } },
      } })).map(({ aliasesVocaux, ordonnanceMedicaments, ...produit }) => ({ ...produit, aliases: [...aliasesVocaux.flatMap((a) => [a.alias, a.transcription]), ...aliasColles(ordonnanceMedicaments)] }));
      const idsUtilises = new Set<string>();
      const lignes = [];
      let nouvellesFiches = 0;
      for (const [index, ligne] of ordonnance.produits.entries()) {
        const option = choix[index];
        const voie = normaliserVoiesCollage(ligne.voie);
        if (ligne.voie && !voie) throw new CollageRefuse(`Voie à vérifier pour « ${ligne.nom} ».`);
        let produit;
        if (option === "__CREER__") {
          const correspondances = correspondancesPharmacieCollage(ligne.nom, catalogue);
          if (!correspondances.length && suggestionNasalgen(ligne.nom, catalogue.filter(p => p.actif))) {
            throw new CollageRefuse("Vérifie la fiche Nasalgen existante avant de créer un produit.");
          }
          if (correspondances.length > 1 || correspondances.some((p) => !p.actif)) {
            throw new CollageRefuse(`« ${ligne.nom} » existe déjà mais sa fiche doit être vérifiée dans la Pharmacie.`);
          }
          produit = correspondances[0];
          if (!produit) {
            const nouvelleFiche = await tx.medicament.create({
              data: { nom: ligne.nom.toLocaleUpperCase("fr"), temporaire: true, actif: true, uniteDosage: null },
              select: { id: true, nom: true, actif: true, temporaire: true },
            });
            produit = { ...nouvelleFiche, aliases: [] };
            catalogue.push(produit);
            nouvellesFiches++;
          }
        } else {
          produit = catalogue.find((p) => p.id === option && p.actif);
        }
        if (!produit) throw new CollageRefuse(`Choisis ou crée la fiche de « ${ligne.nom} ».`);
        if (idsUtilises.has(produit.id)) throw new CollageRefuse("Un médicament est relié deux fois. Vérifie les lignes et les lots.");
        idsUtilises.add(produit.id);
        const j = (v?: string) => v ? Number(v) : null;
        const champs = {
          conditionnement: conditionnementColle(ligne.presentation, ligne.quantite),
          numeroLot: ligne.lot || null,
          voieExtraite: voie,
          posologieExtraite: ligne.dosePrescrite || null,
          administrationInstructions: ligne.rythme || null,
          delaiAttenteViande: j(ligne.viande),
          delaiAttenteAbats: j(ligne.abats),
          delaiAttenteLait: j(ligne.lait),
          precautions: [ligne.precautions, siteVoieCollee(ligne.voie) && `Site indiqué : ${siteVoieCollee(ligne.voie)}.`].filter(Boolean).join(" ") || null,
        };
        const aliasConfirme = aliasConfirmes[index] === true;
        const retenirAge = agesRetenus[index] === true;
        if (aliasConfirme && (suggestionNasalgen(ligne.nom, catalogue.filter(p => p.actif))?.id !== produit.id
          || correspondancesPharmacieCollage(ligne.nom, catalogue).some(p => p.id !== produit.id))) {
          throw new CollageRefuse("Le rapprochement de nom doit être vérifié avant d’être mémorisé.");
        }
        if (retenirAge && (produit.temporaire || !ageMinimalColle(ligne.precautions))) {
          throw new CollageRefuse("L’âge minimal ne peut être retenu que s’il figure dans le texte d’une fiche existante.");
        }
        lignes.push({ produit, ligne, champs, retenirAge, aliasConfirme });
      }
      const première = lignes[0].produit;
      const nomVeto = existante?.veterinaireNom?.trim() || ordonnance.veterinaireNom || null;
      const vetoCompatible = !existante?.veterinaireNom?.trim()
        || cleProduitColle(existante.veterinaireNom) === cleProduitColle(ordonnance.veterinaireNom);
      const contact = vetoCompatible
        ? conserverContactOrdonnance(existante?.extractionStructuree ?? null, ordonnance.veterinaireContact ?? "")
        : undefined;
      const enregistrement = existante
        ? await tx.ordonnance.update({ where: { id: existante.id }, data: {
          veterinaireNom: nomVeto, ...(contact !== undefined && { extractionStructuree: contact }),
        } })
        : await tx.ordonnance.create({ data: {
          numero: ordonnance.numero,
          date: new Date(`${ordonnance.date}T00:00:00Z`),
          medicamentId: première.id,
          medicamentNom: première.nom,
          veterinaireNom: nomVeto,
          extractionStructuree: contact,
        } });

      const produitsAssociés = existante?.medicaments ?? [];
      for (const { produit, ligne, champs, retenirAge, aliasConfirme } of lignes) {
        const candidates = produitsAssociés.filter((p) => p.medicamentId === produit.id);
        if (candidates.length > 1) throw new CollageRefuse(`Plusieurs lignes « ${ligne.nom} » existent déjà. Ne les fusionne pas automatiquement.`);
        const existant = candidates[0];
        const evidenceJson = conserverCollagePharmacie(existant?.evidenceJson ?? null, ligne, retenirAge, aliasConfirme);
        if (existant) {
          const compléter = Object.fromEntries(Object.entries(champs).filter(([champ, valeur]) => (
            valeur !== null && (existant[champ as keyof typeof champs] === null || existant[champ as keyof typeof champs] === "")
          )));
          if (champs.voieExtraite && existant.voieExtraite !== champs.voieExtraite
            && normaliserVoiesCollage(existant.voieExtraite) === champs.voieExtraite) {
            compléter.voieExtraite = champs.voieExtraite;
          }
          if (Object.keys(compléter).length || evidenceJson !== undefined) await tx.ordonnanceMedicament.update({
            where: { id: existant.id }, data: {
              ...compléter,
              evidenceJson,
              ...(!existant.texteSource && compléter.posologieExtraite && { texteSource: SOURCE_CONSIGNES_COLLEES }),
            },
          });
        } else await tx.ordonnanceMedicament.create({
          data: {
            ...champs, evidenceJson, ordonnanceId: enregistrement.id, medicamentId: produit.id,
            nomExtrait: ligne.nom, texteSource: SOURCE_CONSIGNES_COLLEES, statutCorrespondance: produit.temporaire ? "a_verifier" : "matched",
          },
        });
      }
      return { id: enregistrement.id, nouvellesFiches, veterinaireConserve: !vetoCompatible };
    });
    return NextResponse.json(résultat);
  } catch (e) {
    if (e instanceof CollageRefuse) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[ordonnances.collage] échec de la transaction");
    return NextResponse.json({ error: "Enregistrement impossible. Aucune ligne partielle n’a été créée." }, { status: 500 });
  }
}
