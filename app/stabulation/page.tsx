import { prisma } from "@/lib/prisma";
import { getCategorie, formatAge } from "@/lib/utils";
import { getCurrentCycleBreeding } from "@/lib/current-reproduction-cycle";
import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";
import { classifyWeaningWindow } from "@/lib/weaning-dry-off";
import { addDays } from "date-fns";
import Stabulation, { type Animal } from "./StabulationClient";

export const dynamic = "force-dynamic";

export default async function StabulationPage() {
  const rows = await prisma.animal.findMany({
    where: { statut: "ACTIF" },
    orderBy: { nutrav: "asc" },
    select: {
      nutrav: true, danais: true, sexbov: true, estGenisse: true, categorie: true,
      sevreFait: true, tarieFaite: true,
      mere: { select: { nutrav: true } },
      velageVeau: { select: { vache: { select: { nutrav: true } } } },
      reproductionEtatManuel: true, reproductionEtatModifieAt: true,
      saillies: { orderBy: [{ date: "desc" }, { createdAt: "desc" }], select: {
        id: true, date: true, gestation: { select: { etat: true, dateEcho: true, dateVelagePrevue: true } }
      }},
      velagesVache: { orderBy: { date: "desc" }, take: 1, select: { date: true } }
    }
  });
  const active = new Map(rows.map(a => [a.nutrav, a]));
  const today = new Date();
  const animals: Animal[] = rows.map(a => {
    const cat = getCategorie(a.sexbov, a.danais, a.estGenisse, a.categorie);
    const finishing = cat === "A_ENGRAISSER" || cat === "ENGRAISSEMENT";
    const kind: Animal["kind"] = cat === "TAUREAU" ? "Taureau" :
      cat === "VEAU_M" || cat === "VELLE" ? "Veau" :
      cat.includes("GENISSE") ? "Génisse" : "Vache";
    const last = a.velagesVache[0]?.date ?? null;
    const breeding = getCurrentCycleBreeding(a.saillies, last);
    const manual = effectiveManualReproduction(a.reproductionEtatManuel, a.reproductionEtatModifieAt, last);
    const confirmedEmpty = manual === "ROUGE" || (!manual && breeding?.gestation?.etat === "ROUGE");
    const confirmedPregnant = !confirmedEmpty && (manual === "VERT" || manual === "ROSE" || (!manual && breeding?.gestation?.etat === "VERT"));
    const due = confirmedPregnant && breeding ? (breeding.gestation?.dateVelagePrevue ?? addDays(breeding.date, 283)).toISOString().slice(0,10) : undefined;
    const motherId = a.velageVeau?.vache?.nutrav ?? a.mere?.nutrav;
    const mother = motherId ? active.get(motherId) : undefined;
    const weaning = kind === "Veau" && !a.sevreFait
      ? classifyWeaningWindow(a.danais, 6, today)
      : null;
    return { id: a.nutrav, kind, age: formatAge(a.danais), finishing, confirmedEmpty,
      ...(due ? { due } : {}),
      ...(weaning ? {
        weaning: weaning.window === "NOW" && !weaning.reachedThresholdToday ? "aSevrer" : "nonSevres",
        ...(mother && !mother.tarieFaite && mother.nutrav !== a.nutrav ? { mother: mother.nutrav } : {}),
      } : {}),
    };
  });
  return <Stabulation animals={animals} />;
}
