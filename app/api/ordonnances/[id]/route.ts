import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction } from "@/lib/action-log";
import {
  OrdonnanceGroupDeleteError,
  supprimerGroupeOrdonnance,
  type OrdonnanceGroupDeletePersistence,
} from "@/lib/ordonnance-group-delete";
import { lireLignesCatalogue } from "@/lib/ordonnance-catalogue";
import { evidenceAvecConditionnementCorrige } from "@/lib/ordonnance-packaging";

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === "" || value === undefined) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("Valeur numérique invalide");
  return parsed;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const ordonnance = await prisma.ordonnance.findUnique({
    where: { id },
    include: {
      traitements: { include: { animal: { select: { nutrav: true, nobovi: true } } } },
      vaccinations: { include: { animal: { select: { nutrav: true, nobovi: true } } } },
    },
  });
  if (!ordonnance) return NextResponse.json({ error: "Ordonnance non trouvée" }, { status: 404 });
  return NextResponse.json(ordonnance);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const {
    statut, notes, date, numero, veterinaireNom, medicamentNom,
    dose, uniteDosage, voie, frequence, dureeJours, motif, animaux, photoUrl,
    delaiAttenteViandeJ, delaiAttenteLaitJ, precautions, rappels, medicaments,
  } = body;

  const ajouts = lireLignesCatalogue(body.ajoutsMedicaments);
  if (!ajouts) return NextResponse.json({ error: "Liste de médicaments à ajouter invalide" }, { status: 400 });

  if (medicaments !== undefined && !Array.isArray(medicaments)) {
    return NextResponse.json({ error: "Liste de médicaments invalide" }, { status: 400 });
  }

  const prev = await prisma.ordonnance.findUnique({ where: { id } });
  if (!prev) return NextResponse.json({ error: "Ordonnance non trouvée" }, { status: 404 });

  if (body.ordonnanceAttendue !== undefined && (
    body.ordonnanceAttendue?.numero !== prev.numero
    || body.ordonnanceAttendue?.date !== prev.date.toISOString().slice(0, 10)
    || prev.statut === "ARCHIVE"
  )) return NextResponse.json({ error: "L’ordonnance a changé. Vérifie à nouveau le texte avant de l’ajouter." }, { status: 409 });

  const ordonnanceIdsAutorises = medicaments?.length || ajouts.length
    ? (prev.photoUrls
      ? await prisma.ordonnance.findMany({ where: { photoUrls: prev.photoUrls }, select: { id: true } })
      : prev.photoUrl
        ? await prisma.ordonnance.findMany({ where: { photoUrl: prev.photoUrl }, select: { id: true } })
        : [{ id }]).map((item) => item.id)
    : [id];

  const prevFields: Record<string, unknown> = {};
  for (const [key, val] of Object.entries({ statut, notes, date, numero, veterinaireNom, medicamentNom, dose, uniteDosage, voie, frequence, dureeJours, motif, animaux, photoUrl, delaiAttenteViandeJ, delaiAttenteLaitJ, precautions, rappels })) {
    if (val !== undefined) prevFields[key] = (prev as unknown as Record<string, unknown>)[key];
  }

  try {
    const ordonnance = await prisma.$transaction(async (tx) => {
      const updated = await tx.ordonnance.update({
        where: { id },
        data: {
          ...(statut !== undefined && { statut }),
          ...(notes !== undefined && { notes: notes?.trim() || null }),
          ...(date !== undefined && { date: new Date(date) }),
          ...(numero !== undefined && { numero: numero?.trim() || null }),
          ...(veterinaireNom !== undefined && { veterinaireNom: veterinaireNom?.trim() || null }),
          ...(medicamentNom !== undefined && { medicamentNom: medicamentNom?.trim() ?? "" }),
          ...(dose !== undefined && { dose: dose != null ? Number(dose) : null }),
          ...(uniteDosage !== undefined && { uniteDosage: uniteDosage?.trim() || null }),
          ...(voie !== undefined && { voie: voie?.trim() || null }),
          ...(frequence !== undefined && { frequence: frequence?.trim() || null }),
          ...(dureeJours !== undefined && { dureeJours: dureeJours != null ? Number(dureeJours) : null }),
          ...(motif !== undefined && { motif: motif?.trim() || null }),
          ...(animaux !== undefined && { animaux: animaux?.trim() || null }),
          ...(photoUrl !== undefined && { photoUrl }),
          ...(delaiAttenteViandeJ !== undefined && { delaiAttenteViandeJ: delaiAttenteViandeJ != null ? Number(delaiAttenteViandeJ) : null }),
          ...(delaiAttenteLaitJ !== undefined && { delaiAttenteLaitJ: delaiAttenteLaitJ != null ? Number(delaiAttenteLaitJ) : null }),
          ...(precautions !== undefined && { precautions: precautions?.trim() || null }),
          ...(rappels !== undefined && { rappels: rappels?.trim() || null }),
        },
      });

      for (const medicament of medicaments ?? []) {
        if (!medicament || typeof medicament.id !== "string") throw new Error("Médicament invalide");
        if (medicament.storageType === "legacy") {
          if (typeof medicament.ordonnanceId !== "string") throw new Error("Ordonnance médicament invalide");
          if (!ordonnanceIdsAutorises.includes(medicament.ordonnanceId)) {
            throw new Error("Médicament historique hors ordonnance");
          }
          const legacyResult = await tx.ordonnance.updateMany({
            where: { id: medicament.ordonnanceId },
            data: {
              medicamentNom: nullableText(medicament.nomExtrait) ?? "",
              conditionnement: nullableText(medicament.conditionnement),
              voie: nullableText(medicament.voieExtraite),
              dose: nullableNumber(medicament.dose),
              uniteDosage: nullableText(medicament.uniteDosage),
              referenceValue: nullableNumber(medicament.referenceValue),
              referenceUnit: nullableText(medicament.referenceUnit),
              dureeJours: nullableNumber(medicament.dureeExtraite),
              administrationCount: nullableNumber(medicament.administrationCount),
              administrationIntervalHours: nullableNumber(medicament.administrationIntervalHours),
              repeatCondition: nullableText(medicament.repeatCondition),
              delaiAttenteViandeJ: nullableNumber(medicament.delaiAttenteViande),
              delaiAttenteAbatsJ: nullableNumber(medicament.delaiAttenteAbats),
              delaiAttenteLaitJ: nullableNumber(medicament.delaiAttenteLait),
            },
          });
          if (legacyResult.count !== 1) throw new Error("Médicament historique hors ordonnance");
          continue;
        }
        const ligneExistante = medicament.conditionnementManuallyEdited
          ? await tx.ordonnanceMedicament.findFirst({
            where: { id: medicament.id, ordonnanceId: { in: ordonnanceIdsAutorises } },
            select: { evidenceJson: true },
          })
          : null;
        const result = await tx.ordonnanceMedicament.updateMany({
          where: { id: medicament.id, ordonnanceId: { in: ordonnanceIdsAutorises } },
          data: {
            nomExtrait: nullableText(medicament.nomExtrait) ?? "",
            ...(medicament.numeroLot !== undefined && { numeroLot: nullableText(medicament.numeroLot) }),
            conditionnement: nullableText(medicament.conditionnement),
            voieExtraite: nullableText(medicament.voieExtraite),
            posologieExtraite: nullableText(medicament.posologieExtraite),
            dose: nullableNumber(medicament.dose),
            uniteDosage: nullableText(medicament.uniteDosage),
            referenceValue: nullableNumber(medicament.referenceValue),
            referenceUnit: nullableText(medicament.referenceUnit),
            dureeExtraite: nullableNumber(medicament.dureeExtraite),
            administrationCount: nullableNumber(medicament.administrationCount),
            administrationIntervalHours: nullableNumber(medicament.administrationIntervalHours),
            repeatCondition: nullableText(medicament.repeatCondition),
            delaiAttenteViande: nullableNumber(medicament.delaiAttenteViande),
            delaiAttenteAbats: nullableNumber(medicament.delaiAttenteAbats),
            delaiAttenteLait: nullableNumber(medicament.delaiAttenteLait),
            ...(medicament.conditionnementManuallyEdited && {
              evidenceJson: evidenceAvecConditionnementCorrige(
                ligneExistante?.evidenceJson,
                nullableText(medicament.conditionnement),
              ),
            }),
          },
        });
        if (result.count !== 1) throw new Error("Médicament hors ordonnance");
      }

      if (ajouts.length) {
        const lignesExistantes = await tx.ordonnanceMedicament.findMany({
          where: { ordonnanceId: { in: ordonnanceIdsAutorises } }, select: { ordonnanceId: true, medicamentId: true },
        });
        const ids = new Set(lignesExistantes.map((l) => l.medicamentId));
        const legacy = await tx.ordonnance.findMany({
          where: { id: { in: ordonnanceIdsAutorises } }, select: { id: true, medicamentId: true, medicamentNom: true },
        });
        const nomCle = (nom: string) => nom.trim().toLocaleUpperCase("fr");
        const nomsHistoriques = new Set(legacy.filter((l) => !lignesExistantes.some((source) => source.ordonnanceId === l.id)).map((l) => nomCle(l.medicamentNom)));
        for (const l of legacy) if (l.medicamentId) ids.add(l.medicamentId);
        const produits = await tx.medicament.findMany({
          where: { actif: true, id: { in: ajouts.map((l) => l.medicamentId) } }, select: { id: true, nom: true },
        });
        if (produits.length !== ajouts.length) throw new Error("Un médicament sélectionné n’est plus disponible dans la pharmacie.");
        if (!lignesExistantes.some((l) => l.ordonnanceId === id) && prev.medicamentNom.trim()) {
          // L'ancien médicament est stocké sur l'entête. En garder une copie liée
          // avant d'ajouter la première vraie ligne, sans modifier l'acte ni la source.
          const historique = prev.medicamentId ? await tx.medicament.findUnique({ where: { id: prev.medicamentId } }) :
            (await tx.medicament.findMany({ where: { nom: { equals: prev.medicamentNom.trim() } }, take: 2 }))[0];
          if (!historique) throw new Error("Le médicament historique doit d’abord être identifié dans la pharmacie.");
          await tx.ordonnanceMedicament.create({ data: {
            ordonnanceId: id, medicamentId: historique.id, nomExtrait: updated.medicamentNom,
            conditionnement: updated.conditionnement, voieExtraite: updated.voie, dose: updated.dose,
            uniteDosage: updated.uniteDosage, referenceValue: updated.referenceValue,
            referenceUnit: updated.referenceUnit, referenceType: updated.referenceType,
            normalizedDoseValue: updated.normalizedDoseValue, normalizedDoseUnit: updated.normalizedDoseUnit,
            dureeExtraite: updated.dureeJours, administrationCount: updated.administrationCount,
            administrationIntervalHours: updated.administrationIntervalHours, repeatCondition: updated.repeatCondition,
            administrationInstructions: updated.administrationInstructions, precautions: updated.precautions,
            delaiAttenteViande: updated.delaiAttenteViandeJ, delaiAttenteAbats: updated.delaiAttenteAbatsJ,
            delaiAttenteLait: updated.delaiAttenteLaitJ, statutCorrespondance: "matched",
          } });
          ids.add(historique.id);
        }
        for (const ligne of ajouts) {
          const produit = produits.find((p) => p.id === ligne.medicamentId)!;
          if (ids.has(produit.id) || nomsHistoriques.has(nomCle(produit.nom))) continue;
          await tx.ordonnanceMedicament.create({ data: {
            ...ligne, ordonnanceId: id, nomExtrait: produit.nom, statutCorrespondance: "matched",
          } });
        }
      }

      return updated;
    });

    const desc = "Ordonnance mise à jour";
    let undoId = "";
    try {
      undoId = await logAction("PATCH_ORDONNANCE", desc, { op: "update", model: "ordonnance", where: { id }, data: prevFields });
    } catch {}

    return NextResponse.json({ ...ordonnance, _undoId: undoId, _undoDesc: desc });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const publique = ["Un médicament sélectionné n’est plus disponible dans la pharmacie.", "Le médicament historique doit d’abord être identifié dans la pharmacie."].includes(message);
    return NextResponse.json({ error: publique ? message : "Enregistrement de l’ordonnance impossible." }, { status: publique ? 400 : 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const result = await prisma.$transaction((tx) => supprimerGroupeOrdonnance(
      tx as unknown as OrdonnanceGroupDeletePersistence,
      id,
    ));
    return NextResponse.json({ ok: true, deleted: result.count });
  } catch (error) {
    if (error instanceof OrdonnanceGroupDeleteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.code === "NOT_FOUND" ? 404 : 409 },
      );
    }
    console.error("[ordonnances.delete] Suppression du groupe impossible", error);
    return NextResponse.json({ error: "Suppression impossible" }, { status: 500 });
  }
}
