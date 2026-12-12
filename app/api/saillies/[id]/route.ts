import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

class EditError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || typeof body.version !== "string"
      || (!Object.hasOwn(body, "date") && !Object.hasOwn(body, "taureauId"))
      || (Object.hasOwn(body, "taureauId") && body.taureauId !== null
        && (typeof body.taureauId !== "string" || !body.taureauId.trim()))) {
      throw new EditError(400, "Correction invalide.");
    }
    let correctedDate: Date | undefined;
    if (Object.hasOwn(body, "date")) {
      if (typeof body.date !== "string" || !DAY.test(body.date)) throw new EditError(400, "Date invalide.");
      correctedDate = new Date(`${body.date}T00:00:00.000Z`);
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      if (isNaN(correctedDate.getTime()) || correctedDate.toISOString().slice(0, 10) !== body.date || body.date > today) {
        throw new EditError(400, "Saisis une date valide, pas dans le futur.");
      }
    }

    await prisma.$transaction(async tx => {
      const current = await tx.saillie.findUnique({
        where: { id },
        include: { gestation: { include: { velage: { select: { id: true } } } } },
      });
      if (!current) throw new EditError(404, "Saillie introuvable.");
      const changed = () => new EditError(409, "Cette saillie a changé depuis l’ouverture. Actualise la fiche et réessaie.");
      if (current.updatedAt.toISOString() !== body.version) throw changed();
      if (current.gestation?.velage) throw new EditError(409, "Un vêlage est déjà lié : corrige d’abord l’historique concerné.");
      const movesDate = correctedDate && correctedDate.toISOString().slice(0, 10) !== current.date.toISOString().slice(0, 10);
      if (movesDate && correctedDate) {
        if (current.estimation || current.gestation?.dateEcho || current.gestation?.dateVelagePrevue) {
          throw new EditError(409, "Cette date est liée à une échographie ou un terme déjà saisi.");
        }
        const start = new Date(Math.min(+current.date, +correctedDate));
        const end = new Date(Math.max(+current.date, +correctedDate));
        const [birth, calving, otherBreeding, activeAutomaticCheck] = await Promise.all([
          tx.animal.findUnique({ where: { id: current.animalId }, select: { danais: true } }),
          tx.velage.findFirst({ where: { vacheId: current.animalId, date: { gte: start, lte: end } }, select: { id: true } }),
          tx.saillie.findFirst({ where: { animalId: current.animalId, id: { not: id }, date: { gte: start, lte: end } }, select: { id: true } }),
          tx.demandeEchographie.findFirst({ where: { saillieId: id, origine: "AUTOMATIQUE", etat: "A_FAIRE" }, select: { id: true } }),
        ]);
        if (birth?.danais && correctedDate < birth.danais) throw new EditError(400, "La date précède la naissance de l’animal.");
        if (calving || otherBreeding) {
          throw new EditError(409, "Cette correction changerait l’ordre avec un autre vêlage ou une autre saillie. Vérifie le cycle avant de la déplacer.");
        }
        if (activeAutomaticCheck) throw new EditError(409, "Une échographie est déjà à faire pour cette saillie. Vérifie la demande avant de changer sa date.");
      }
      const taureauId = Object.hasOwn(body, "taureauId") ? body.taureauId as string | null : current.taureauId;
      if (current.type === "IA" && current.taureauId && !taureauId) {
        throw new EditError(400, "Choisis le taureau de remplacement pour cette IA.");
      }
      if (taureauId && taureauId !== current.taureauId
        && !await tx.taureau.findUnique({ where: { id: taureauId }, select: { id: true } })) {
        throw new EditError(400, "Taureau introuvable.");
      }
      if (!movesDate && taureauId === current.taureauId) return;
      const updated = await tx.saillie.updateMany({
        where: { id, updatedAt: current.updatedAt },
        data: { ...(movesDate ? { date: correctedDate } : {}), taureauId },
      });
      if (!updated.count) throw changed();
      await tx.actionLog.create({ data: {
        type: "UPDATE_SAILLIE",
        description: "Date ou taureau de la saillie corrigé",
        revertData: JSON.stringify({ op: "update", model: "saillie", where: { id }, data: {
          date: current.date.toISOString(), taureauId: current.taureauId,
        } }),
      } });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof EditError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("PATCH /api/saillies/[id] error:", error);
    return NextResponse.json({ error: "Correction impossible pour le moment." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const saillie = await prisma.saillie.findUnique({
      where: { id },
      include: { gestation: { include: { velage: true } } },
    });

    if (!saillie) {
      return NextResponse.json({ error: "Saillie introuvable" }, { status: 404 });
    }

    if (saillie.gestation?.velage) {
      return NextResponse.json(
        { error: "Impossible de supprimer : un vêlage est déjà enregistré pour cette saillie" },
        { status: 400 }
      );
    }

    if (saillie.gestation) {
      await prisma.gestation.delete({ where: { id: saillie.gestation.id } });
    }

    await prisma.saillie.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/saillies/[id] error:", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
