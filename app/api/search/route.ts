import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { differenceInDays } from "date-fns";
import { getCategorieLabel, isMheVendable } from "@/lib/utils";
import { lireSortieAffichee } from "@/lib/animal-exit-display";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 1) return NextResponse.json([]);

  // Réservé à la recherche de fiches : les sélecteurs sanitaires restent
  // strictement limités aux animaux actifs, sans changer leurs appels.
  const includeArchives = request.nextUrl.searchParams.get("archives") === "1";
  const numero = q.replace(/\s+/g, "").toUpperCase();
  const select = {
    id: true,
    nutrav: true,
    nobovi: true,
    danais: true,
    sexbov: true,
    estGenisse: true,
    categorie: true,
    statut: true,
    notes: true,
    sortie: { select: { id: true, type: true, date: true, categorieSortie: true } },
    vaccinations: { select: { vaccin: true, date: true } },
    pesees: { orderBy: { date: "desc" as const }, take: 1, select: { poids: true, date: true } },
    saillies: {
      orderBy: { date: "desc" as const },
      take: 1,
      select: { gestation: { select: { etat: true, dateVelagePrevue: true } } },
    },
  } as const;

  const exact = [
    { nutrav: numero },
    { nunati: numero },
    { numeroNational: numero },
    { nobovi: { in: [q, q.toUpperCase(), q.toLowerCase(), q.charAt(0).toUpperCase() + q.slice(1).toLowerCase()] } },
  ];
  const animaux = includeArchives ? await (async () => {
    const [identiques, proches] = await Promise.all([
    prisma.animal.findMany({
      where: { OR: exact },
      select,
      take: 8,
      orderBy: [{ statut: "asc" }, { nutrav: "asc" }],
    }),
    prisma.animal.findMany({
      where: {
        OR: [
          { nutrav: { contains: numero } },
          { nobovi: { contains: q } },
          { nunati: { contains: numero } },
          { numeroNational: { contains: numero } },
        ],
      },
      select,
      take: 16,
      orderBy: [{ statut: "asc" }, { nutrav: "asc" }],
    }),
  ]);
    return [...new Map([...identiques, ...proches].map(a => [a.id, a])).values()].slice(0, 8);
  })() : await prisma.animal.findMany({
    where: { statut: "ACTIF", OR: [{ nutrav: { contains: q } }, { nobovi: { contains: q } }, { nunati: { contains: q } }] },
    select,
    take: 8,
    orderBy: { nutrav: "asc" },
  });

  const now = new Date();

  const results = animaux.map((a) => {
    const ageJours = differenceInDays(now, a.danais);
    const moisAge = Math.floor(ageJours / 30);
    const ageLabel =
      moisAge >= 24
        ? `${Math.floor(moisAge / 12)} ans ${moisAge % 12 > 0 ? `${moisAge % 12} m` : ""}`.trim()
        : `${moisAge} m`;

    const sortie = includeArchives ? lireSortieAffichee(a) : null;
    const mhe = sortie ? { vendable: false, reason: "" } : isMheVendable(a.vaccinations.map((v) => ({ vaccin: v.vaccin, date: v.date })));
    const etat = a.saillies[0]?.gestation?.etat ?? null;
    const dernierePesee = a.pesees[0] ?? null;
    const categorie = sortie
      ? sortie.categorieLabel ?? (a.categorie ? getCategorieLabel(a.sexbov, a.danais, a.estGenisse, a.categorie) : a.sexbov === "F" ? "Femelle" : "Mâle")
      : includeArchives ? getCategorieLabel(a.sexbov, a.danais, a.estGenisse, a.categorie) : (a.sexbov === "F" ? (a.estGenisse ? "Génisse" : "Vache") : "Mâle");

    return {
      id: a.id,
      nutrav: a.nutrav,
      nom: a.nobovi,
      ageLabel: sortie ? "" : ageLabel,
      categorie,
      sortieLabel: sortie?.label ?? null,
      etatGestation: sortie ? null : etat,
      mheVendable: mhe.vendable,
      mheRaison: mhe.reason,
      dernierPoids: sortie ? null : dernierePesee?.poids ?? null,
    };
  });

  return NextResponse.json(results);
}
