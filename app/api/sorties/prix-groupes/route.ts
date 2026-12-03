import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction } from "@/lib/action-log";
import { missingPricePatch, parseSaleUnitPrice, uniqueAnimalIds } from "@/lib/grouped-sale";

const CONFLICT = "VENTES_MODIFIEES";

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const ids = uniqueAnimalIds(body?.ids);
  const mode = body?.mode;
  const price = typeof body?.prix === "string" ? parseSaleUnitPrice(body.prix) : null;
  if (ids.length === 0 || ids.length > 200 || ids.length !== body?.ids?.length ||
      (mode !== "VIF" && mode !== "CARCASSE") || price === null) {
    return NextResponse.json({ error: "Sélectionne de 1 à 200 ventes et indique un prix par kg valide." }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      const sales = await tx.sortie.findMany({ where: { id: { in: ids } } });
      if (sales.length !== ids.length) throw new Error(CONFLICT);
      for (const sale of sales) {
        const data = missingPricePatch(sale, mode, price);
        if (!data) throw new Error(CONFLICT);
        const result = await tx.sortie.updateMany({
          where: {
            id: sale.id, type: sale.type, modeVente: sale.modeVente, updatedAt: sale.updatedAt, prixKilo: null,
            ...(mode === "VIF" ? { prixKgVif: null } : { prixKgCarcasse: null }),
          },
          data,
        });
        if (result.count !== 1) throw new Error(CONFLICT);
      }
    });
  } catch (error) {
    if (error instanceof Error && (error.message === CONFLICT || ("code" in error && error.code === "P2034"))) {
      return NextResponse.json({ error: "Une vente a changé ou a déjà un prix. Aucun prix n’a été modifié. Actualise la liste." }, { status: 409 });
    }
    console.error("PATCH /api/sorties/prix-groupes", error);
    return NextResponse.json({ error: "Impossible de compléter les prix pour le moment." }, { status: 500 });
  }

  await logAction("UPDATE_SORTIE", `Prix au kg complété pour ${ids.length} vente(s)`, []).catch(console.error);
  return NextResponse.json({ count: ids.length });
}
