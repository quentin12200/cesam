import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CANCELLED_ECHO_LOG, CANCELLED_ECHO_PREFIX, isPlannedEchoAction } from "@/lib/animal-planned-echo-actions";
import { plannedMedicationName } from "@/lib/planned-action-medication";

export async function POST(request: NextRequest) {
  const b = await request.json().catch(() => null);
  const raw: unknown = b?.eventIds;
  if (!Array.isArray(raw) || !raw.every((x: unknown) => typeof x === "string" && x.length > 0)) return NextResponse.json({error:"Sélection invalide."},{status:400});
  const eventIds: string[] = [...new Set<string>(raw)];
  if (!eventIds.length || eventIds.length > 200) return NextResponse.json({error:"Sélection invalide."}, {status:400});
  try {
    const actionId = await prisma.$transaction(async tx => {
      const events = await tx.evenementSanitaire.findMany({
        where: {id:{in:eventIds}},
        select: {id:true, type:true, categorie:true, resolu:true, dateResolu:true, animalId:true, animal:{select:{statut:true}}, _count:{select:{traitements:true}}},
      });
      if (events.length !== eventIds.length || events.some(e => e.resolu || e._count.traitements > 0 || !isPlannedEchoAction(e) || e.animal.statut !== "ACTIF" || plannedMedicationName(e.type) === "a reverifier" || plannedMedicationName(e.type) !== plannedMedicationName(events[0].type))) throw new Error("Conflit");
      const date = new Date();
      const archive = [];
      for (const e of events) {
        const cancelledType = CANCELLED_ECHO_PREFIX + e.type;
        const claim = await tx.evenementSanitaire.updateMany({
          where: {id:e.id, type:e.type, categorie:e.categorie, resolu:false},
          data: {type:cancelledType, resolu:true, dateResolu:date},
        });
        if (claim.count !== 1) throw new Error("Conflit");
        archive.push({id:e.id, type:e.type, dateResolu:e.dateResolu?.toISOString() ?? null, cancelledType, cancelledAt:date.toISOString()});
      }
      const log = await tx.actionLog.create({data:{
        type:CANCELLED_ECHO_LOG,
        description:"Soins prévus annulés · " + events[0].type + " · " + events.length + " animal(aux)",
        revertData:JSON.stringify(archive),
      },select:{id:true}});
      return log.id;
    }, {isolationLevel:"Serializable"});
    return NextResponse.json({count:eventIds.length,_undoId:actionId});
  } catch {
    return NextResponse.json({error:"Annulation non confirmée. Actualise Ma journée avant de réessayer."},{status:409});
  }
}
