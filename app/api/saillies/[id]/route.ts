import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const day = body?.date;
  const previousDate = body?.previousDate;
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)
    || typeof previousDate !== "string") {
    return NextResponse.json({ error: "Date invalide." }, { status: 400 });
  }
  const date = new Date(day);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    return NextResponse.json({ error: "Date invalide." }, { status: 400 });
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const saillie = await tx.saillie.findUnique({
        where: { id },
        select: {
          date: true,
          animal: { select: { danais: true } },
          gestation: { select: { dateEcho: true, velage: { select: { date: true } } } },
        },
      });
      if (!saillie) return NextResponse.json({ error: "Saillie introuvable." }, { status: 404 });
      if (saillie.date.toISOString() !== previousDate) {
        return NextResponse.json({ error: "La date a changé. Actualisez la page avant de la corriger." }, { status: 409 });
      }

      const dayOf = (value: Date) => value.toISOString().slice(0, 10);
      if (day < dayOf(saillie.animal.danais)) {
        return NextResponse.json({ error: "La date précède la naissance de l’animal." }, { status: 400 });
      }
      const echo = saillie.gestation?.dateEcho;
      const calving = saillie.gestation?.velage?.date;
      if ((echo && day > dayOf(echo)) || (calving && day >= dayOf(calving))) {
        return NextResponse.json({ error: "La date est incompatible avec l’échographie ou le vêlage associé." }, { status: 400 });
      }
      await tx.saillie.update({ where: { id }, data: { date } });
      return NextResponse.json({ date: date.toISOString() });
    });
  } catch (error) {
    console.error("PATCH /api/saillies/[id] error:", error);
    return NextResponse.json({ error: "La date n’a pas pu être enregistrée." }, { status: 500 });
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
