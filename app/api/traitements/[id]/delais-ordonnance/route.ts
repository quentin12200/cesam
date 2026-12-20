import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { proposerDelaisOrdonnanceActe } from "@/lib/ordonnance-delais-acte";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await request.json() as { confirme?: unknown; ordonnanceId?: unknown; viande?: unknown; lait?: unknown };
    if (body.confirme !== true || typeof body.ordonnanceId !== "string") {
      return NextResponse.json({ error: "Confirme l’ordonnance et les délais de cet acte." }, { status: 400 });
    }
    const resultat = await prisma.$transaction(async tx => {
      const acte = await tx.traitement.findUnique({ where: { id }, include: { medicament: true } });
      if (!acte?.medicamentId || !acte.medicament?.actif || acte.medicament.temporaire) return null;
      const lignes = await tx.ordonnanceMedicament.findMany({
        where: { medicamentId: acte.medicamentId, ordonnance: { statut: "VALIDE" } },
        include: { ordonnance: true },
      });
      const p = proposerDelaisOrdonnanceActe(acte, lignes);
      if (!p || p.ordonnanceId !== body.ordonnanceId || p.viande !== body.viande || p.lait !== body.lait) return null;
      const changes = {
        ...(p.viande !== null && { delaiAttenteViandeJ: p.viande }),
        ...(p.lait !== null && { delaiAttenteLaitJ: p.lait }),
        ...(p.rattacher && { ordonnanceId: p.ordonnanceId, ordonnanceNumero: acte.ordonnanceNumero || p.numero, ordonnanceAAssocier: false }),
      };
      const u = await tx.traitement.updateMany({
        where: { id, medicamentId: acte.medicamentId, statut: acte.statut, ordonnanceId: acte.ordonnanceId, ordonnanceNumero: acte.ordonnanceNumero,
          delaiAttenteViandeJ: acte.delaiAttenteViandeJ, delaiAttenteLaitJ: acte.delaiAttenteLaitJ },
        data: changes,
      });
      if (u.count !== 1) return null;
      await tx.actionLog.create({ data: {
        type: "PATCH_TRAITEMENT", description: `Délais d’attente repris de l’ordonnance ${p.numero ?? p.ordonnanceId}`,
        revertData: JSON.stringify({ op: "update", model: "traitement", where: { id },
          data: Object.fromEntries(Object.keys(changes).map(k => [k, acte[k as keyof typeof changes]])) }),
      } });
      return { ok: true };
    });
    return resultat ? NextResponse.json(resultat) : NextResponse.json({ error: "Ce rapprochement n’est plus disponible. Recharge la fiche pour vérifier les délais." }, { status: 409 });
  } catch {
    return NextResponse.json({ error: "Impossible de reprendre les délais de cette ordonnance." }, { status: 500 });
  }
}
