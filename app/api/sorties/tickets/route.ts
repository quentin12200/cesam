import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readSaleTicketGroups } from "@/lib/sale-ticket-groups";
import { cleanBuyerName, parseTicketValue, saleTicketIdentity, saleTicketMode, ticketAmountsPatch } from "@/lib/sale-tickets";

const CONFLICT = "TICKET_MODIFIE";
type Change = { id: string; version: string; poids?: number; prix?: number };

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const invalid = () => NextResponse.json({ error: "Vérifie les poids, les prix et les lignes du ticket." }, { status: 400 });
  if (typeof body?.ticket !== "string" || !Array.isArray(body.lignes) || body.lignes.length < 1 || body.lignes.length > 200) return invalid();

  if (body.marchand !== undefined && (typeof body.marchand !== "string" || !body.marchand.trim() || body.marchand.length > 120)) return invalid();
  const marchand = body.marchand === undefined ? undefined : cleanBuyerName(body.marchand);
  const changes = new Map<string, Change>();
  for (const line of body.lignes) {
    if (typeof line?.id !== "string" || !line.id || changes.has(line.id) || typeof line.version !== "string" ||
      (marchand === undefined && line.poids === undefined && line.prix === undefined)) return invalid();
    const poids = line.poids === undefined ? undefined : parseTicketValue(line.poids, "poids");
    const prix = line.prix === undefined ? undefined : parseTicketValue(line.prix, "prix");
    if (poids === null || prix === null) return invalid();
    changes.set(line.id, { id: line.id, version: line.version, poids, prix });
  }

  try {
    await prisma.$transaction(async tx => {
      const groups = await readSaleTicketGroups(tx);
      const sales = await tx.sortie.findMany({ where: { id: { in: [...changes.keys()] } } });
      if (sales.length !== changes.size) throw new Error(CONFLICT);
      if (marchand !== undefined) {
        const first = sales[0];
        const from = new Date(saleTicketIdentity(first, groups).date);
        const to = new Date(from.getTime() + 86400000);
        const daySales = await tx.sortie.findMany({ where: { date: { gte: from, lt: to }, type: { in: ["ELEVAGE", "BOUCHERIE"] } } });
        const allLines = daySales.filter(s => saleTicketIdentity(s, groups).key === body.ticket);
        if (allLines.length !== changes.size || !allLines.every(s => changes.has(s.id))) throw new Error(CONFLICT);
      }
      for (const sale of sales) {
        const change = changes.get(sale.id)!;
        if (sale.updatedAt.toISOString() !== change.version || saleTicketIdentity(sale, groups).key !== body.ticket) throw new Error(CONFLICT);
        const data = !saleTicketMode(sale) ? null : change.poids !== undefined || change.prix !== undefined ? ticketAmountsPatch(sale, change) : {};
        if (!data) throw new Error(CONFLICT);
        const saved = await tx.sortie.updateMany({ where: { id: sale.id, updatedAt: sale.updatedAt }, data: { ...data, ...(marchand !== undefined ? { acheteur: marchand } : {}), updatedAt: new Date() } });
        if (saved.count !== 1) throw new Error(CONFLICT);
      }
    });
  } catch (error) {
    if (error instanceof Error && (error.message === CONFLICT || ("code" in error && error.code === "P2034"))) {
      return NextResponse.json({ error: "Le ticket a changé depuis son ouverture. Rien n’a été modifié. Ferme-le et actualise la page." }, { status: 409 });
    }
    console.error("PATCH /api/sorties/tickets", error);
    return NextResponse.json({ error: "Impossible d’enregistrer le ticket pour le moment." }, { status: 500 });
  }
  return NextResponse.json({ count: changes.size });
}
