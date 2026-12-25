import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { RevertStep } from "@/lib/action-log";
import { CANCELLED_ECHO_LOG, CANCELLED_ECHO_PREFIX } from "@/lib/animal-planned-echo-actions";
import { HEAT_CANCELLATION_TYPE, readHeatCancellation } from "@/lib/heat-cancellation.mjs";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ actionId: string }> }
) {
  const { actionId } = await params;

  const log = await prisma.actionLog.findUnique({ where: { id: actionId } });
  if (!log) return NextResponse.json({ error: "Action non trouvée" }, { status: 404 });
  if (log.reverted) return NextResponse.json({ error: "Déjà annulée" }, { status: 409 });
  if (log.type === "CORRECTION_SEVRAGE") return NextResponse.json({error:"Le sevrage a été corrigé. Utilise la fiche ou le suivi de sevrage pour un nouvel enregistrement."},{status:409});

  if (log.type === HEAT_CANCELLATION_TYPE) {
    const heat = readHeatCancellation(log.revertData);
    if (!heat) return NextResponse.json({ error: "Archive de chaleur invalide" }, { status: 409 });
    try {
      await prisma.$transaction(async (tx) => {
        const claim = await tx.actionLog.updateMany({
          where: { id: actionId, type: HEAT_CANCELLATION_TYPE, reverted: false },
          data: { reverted: true, revertedAt: new Date() },
        });
        if (claim.count !== 1) throw new Error("Déjà restaurée");
        await tx.chaleur.create({ data: {
          ...heat, date: new Date(heat.date), createdAt: new Date(heat.createdAt), updatedAt: new Date(heat.updatedAt),
        } });
      });
      return NextResponse.json({ ok: true });
    } catch (error) {
      console.error("Restauration chaleur impossible:", error);
      return NextResponse.json({ error: "Impossible de restaurer cette chaleur. Aucune autre donnée n'a été modifiée." }, { status: 409 });
    }
  }

  if (log.type === CANCELLED_ECHO_LOG) {
    try {
      const entries = JSON.parse(log.revertData) as {id:string; type:string; cancelledType:string; cancelledAt:string; dateResolu:string|null}[];
      if (!Array.isArray(entries) || !entries.length || entries.some(e => !e.id || typeof e.type !== "string" || e.cancelledType !== CANCELLED_ECHO_PREFIX + e.type || !Number.isFinite(Date.parse(e.cancelledAt)))) throw new Error("Archive invalide");
      await prisma.$transaction(async tx => {
        const claimed = await tx.actionLog.updateMany({where:{id:actionId, type:CANCELLED_ECHO_LOG, reverted:false},data:{reverted:true, revertedAt:new Date()}});
        if (claimed.count !== 1) throw new Error("Déjà restaurée");
        for (const e of entries) {
          const restored = await tx.evenementSanitaire.updateMany({
            where:{id:e.id, type:e.cancelledType, resolu:true, dateResolu:new Date(e.cancelledAt)},
            data:{type:e.type, resolu:false, dateResolu:e.dateResolu ? new Date(e.dateResolu) : null},
          });
          if (restored.count !== 1) throw new Error("Action modifiée");
        }
      }, {isolationLevel:"Serializable"});
      return NextResponse.json({ok:true});
    } catch {
      return NextResponse.json({error:"Impossible de rétablir les rappels. Aucune autre donnée n’a été modifiée."}, {status:409});
    }
  }

  if (log.type === "SALE_TICKET_MEMBERSHIP") return NextResponse.json({ error: "Corrige ce ticket depuis Finances." }, { status: 409 });
  if (log.type === "CREATE_SORTIE" && log.description.startsWith("Vente groupée :")) {
    const edits = await prisma.actionLog.findMany({ where: { type: "SALE_TICKET_MEMBERSHIP", reverted: false }, select: { revertData: true } });
    if (edits.some(edit => {
      try { return (JSON.parse(edit.revertData).previousGroups ?? []).includes(log.id); } catch { return false; }
    })) return NextResponse.json({ error: "Ce lot a été modifié depuis sa création. Ouvre son ticket dans Finances." }, { status: 409 });
  }

  const raw = JSON.parse(log.revertData);
  const steps: RevertStep[] = Array.isArray(raw) ? raw : [raw];

  try {
    const db = prisma as unknown as Record<string, { delete: (a: unknown) => Promise<unknown>; update: (a: unknown) => Promise<unknown>; create: (a: unknown) => Promise<unknown> }>;
    for (const step of steps) {
      if (step.op === "delete") {
        await db[step.model].delete({ where: { id: step.id } });
      } else if (step.op === "update") {
        await db[step.model].update({ where: step.where, data: step.data });
      } else if (step.op === "create") {
        await db[step.model].create({ data: step.data });
      }
    }

    await prisma.actionLog.update({
      where: { id: actionId },
      data: { reverted: true, revertedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/undo error:", err);
    return NextResponse.json({ error: "Erreur lors de l'annulation" }, { status: 500 });
  }
}
