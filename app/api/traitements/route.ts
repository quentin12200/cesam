import { delaiRenseigne } from "@/lib/withdrawal";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction, type RevertStep } from "@/lib/action-log";
import type { PrismaClient } from "@prisma/client";
import { isPlannedEchoAction } from "@/lib/animal-planned-echo-actions";
import { matchPlannedMedication } from "@/lib/planned-action-medication";
import { validEchoDate } from "@/lib/echo-session-extras";
import { normaliserUniteDose } from "@/lib/dose-units";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const statut = searchParams.get("statut");
  const animalId = searchParams.get("animalId");

  const traitements = await prisma.traitement.findMany({
    where: {
      ...(statut ? { statut } : {}),
      ...(animalId ? { animalId } : {}),
    },
    include: {
      animal: { select: { id: true, nutrav: true, nobovi: true } },
      medicament: { select: { id: true, nom: true, delaiAttenteViandeJ: true } },
    },
    orderBy: { dateDebut: "desc" },
  });

  return NextResponse.json(traitements);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const {
    animalId, evenementId, medicamentId, medicamentNom, dateDebut, dureeJours, voie, frequence,
    dose, doseRecommandee, uniteDosage, poidsUtilise, motif, veterinaire, executant, doseUnique,
    ordonnanceNumero, ordonnanceId, ordonnanceAAssocier, delaiAttenteViandeJ, delaiAttenteLaitJ, notes, completePlannedAction,
  } = body;
    if ([delaiAttenteViandeJ,delaiAttenteLaitJ].some(v=>v!=null&&!delaiRenseigne(v))) return NextResponse.json({error:"Délai invalide"},{status:400});

  if (!animalId || !medicamentNom?.trim() || !dateDebut) {
    return NextResponse.json({ error: "animalId, medicamentNom et dateDebut requis" }, { status: 400 });
  }

  if (!evenementId || !medicamentId) {
    return NextResponse.json(
      { error: "Tout nouveau traitement doit etre lie a un evenement sanitaire et a un medicament de la Pharmacie" },
      { status: 400 }
    );
  }

  const evenement = await prisma.evenementSanitaire.findFirst({
    where: { id: evenementId, animalId },
    select: { id: true, type: true, categorie: true, resolu: true, dateResolu: true },
  });
  if (!evenement) return NextResponse.json({ error: "Événement introuvable pour cet animal" }, { status: 400 });

  const complete = completePlannedAction === true;
  if (complete) {
    const todayParis = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris"}).format(new Date());
    const product = matchPlannedMedication(evenement.type, await prisma.medicament.findMany({
      where:{actif:true},select:{id:true,nom:true},
    }));
    if (evenement.resolu || !isPlannedEchoAction(evenement)) return NextResponse.json({error:"Cette action a déjà été réalisée ou n’est plus planifiée."},{status:409});
    if (product?.id !== medicamentId || !validEchoDate(dateDebut) || dateDebut > todayParis) {
      return NextResponse.json({error:"Le médicament et la date doivent correspondre à une action effectivement réalisée."},{status:400});
    }
    if (typeof dose !== "number" || !Number.isFinite(dose) || dose <= 0 ||
        typeof uniteDosage !== "string" || !normaliserUniteDose(uniteDosage)) {
      return NextResponse.json({error:"Indique la dose réellement administrée et son unité."},{status:400});
    }
  }

  const createTreatment = (db: Pick<PrismaClient,"traitement">) => db.traitement.create({
    data: {
      animalId,
      evenementId: evenementId ?? null,
      medicamentId: medicamentId ?? null,
      medicamentNom: medicamentNom.trim(),
      dateDebut: new Date(dateDebut),
      dureeJours: doseUnique ? 1 : dureeJours ?? 1,
      doseUnique: doseUnique === true,
      voie: voie?.trim() || null,
      frequence: doseUnique ? null : frequence?.trim() || null,
      dose: dose ?? null,
      doseRecommandee: doseRecommandee ?? null,
      uniteDosage: uniteDosage?.trim() || null,
      poidsUtilise: poidsUtilise ?? null,
      motif: motif?.trim() || null,
      veterinaire: veterinaire?.trim() || null,
      executant: typeof executant === "string" ? executant.trim() || null : null,
      ordonnanceNumero: ordonnanceNumero?.trim() || null,
      ordonnanceId: ordonnanceId ?? null,
      ordonnanceAAssocier: ordonnanceAAssocier ?? false,
      delaiAttenteViandeJ: delaiAttenteViandeJ ?? null,
      delaiAttenteLaitJ: delaiAttenteLaitJ ?? null,
      notes: [notes?.trim(), (delaiAttenteViandeJ == null || delaiAttenteLaitJ == null) ? "[DELAIS_A_COMPLETER]" : ""].filter(Boolean).join("\n") || null,
      statut: doseUnique ? "TERMINE" : "EN_COURS",
    },
    include: {
      animal: { select: { id: true, nutrav: true, nobovi: true } },
      medicament: { select: { id: true, nom: true, delaiAttenteViandeJ: true } },
    },
  });

  // Link and close the scheduled action in the same transaction, only when
  // the user explicitly saves an administration of the recognized medicine.
  const traitement = complete
    ? await prisma.$transaction(async tx => {
        const updated = await tx.evenementSanitaire.updateMany({
          where:{id:evenement.id,animalId,resolu:false,type:evenement.type,categorie:evenement.categorie},
          data:{resolu:true,dateResolu:new Date()},
        });
        if (updated.count !== 1) return null;
        return createTreatment(tx);
      })
    : await createTreatment(prisma);
  if (!traitement) return NextResponse.json({error:"L’action a déjà été réalisée. Actualise la fiche."},{status:409});

  const desc = `Traitement ${traitement.medicamentNom} enregistré pour ${traitement.animal.nutrav}`;
  let undoId = "";
  try {
    const undo: RevertStep[] = [{ op: "delete", model: "traitement", id: traitement.id }];
    if (complete) undo.push({op:"update",model:"evenementSanitaire",where:{id:evenement.id},data:{resolu:false,dateResolu:evenement.dateResolu?.toISOString() ?? null}});
    undoId = await logAction("CREATE_TRAITEMENT", desc, complete ? undo : undo[0]);
  } catch {}

  return NextResponse.json({ ...traitement, _undoId: undoId, _undoDesc: desc }, { status: 201 });
}

