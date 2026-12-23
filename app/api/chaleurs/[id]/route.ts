import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { HEAT_CANCELLATION_TYPE, heatCancellationStep } from "@/lib/heat-cancellation.mjs";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const { date, observedAt, notes } = await request.json();
    if (!date) {
      return NextResponse.json({ error: "Date requise" }, { status: 400 });
    }
    const chaleurDate = new Date(observedAt ?? date);
    if (Number.isNaN(chaleurDate.getTime())) {
      return NextResponse.json({ error: "Date invalide" }, { status: 400 });
    }
    if (chaleurDate.getTime() > Date.now()) {
      return NextResponse.json({ error: "La date et l’heure ne peuvent pas être dans le futur" }, { status: 400 });
    }
    const chaleur = await prisma.chaleur.update({
      where: { id },
      data: {
        date: chaleurDate,
        notes: typeof notes === "string" ? notes.trim() || null : null,
        updatedAt: new Date(),
      },
    });
    return NextResponse.json(chaleur);
  } catch (error) {
    console.error(`PATCH /api/chaleurs/${id} error:`, error);
    return NextResponse.json({ error: "Modification impossible" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    // La chaleur sort des rappels, mais sa saisie originale reste restaurable.
    const actionId = await prisma.$transaction(async (tx) => {
      const chaleur = await tx.chaleur.findUnique({ where: { id } });
      if (!chaleur) return null;
      const archive = await tx.actionLog.create({
        data: {
          type: HEAT_CANCELLATION_TYPE,
          description: "Chaleur annulée",
          revertData: JSON.stringify(heatCancellationStep(chaleur)),
        },
        select: { id: true },
      });
      // Une modification concurrente empêche de retirer une version non archivée.
      const deleted = await tx.chaleur.deleteMany({ where: { id, updatedAt: chaleur.updatedAt } });
      if (deleted.count !== 1) throw new Error("La chaleur a changé");
      return archive.id;
    });
    if (!actionId) return NextResponse.json({ error: "Chaleur introuvable ou déjà annulée" }, { status: 404 });
    return NextResponse.json({ ok: true, _undoId: actionId, _undoDesc: "Chaleur annulée" });
  } catch (error) {
    console.error(`DELETE /api/chaleurs/${id} error:`, error);
    return NextResponse.json({ error: "Suppression impossible" }, { status: 500 });
  }
}
