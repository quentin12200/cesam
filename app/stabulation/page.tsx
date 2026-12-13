import { prisma } from "@/lib/prisma";
import { getCategorie, formatAge } from "@/lib/utils";
import { getCurrentCycleBreeding } from "@/lib/current-reproduction-cycle";
import { effectiveManualReproduction } from "@/lib/calving-reproduction-reset";
import { classifyWeaningWindow, resolveCalfMother } from "@/lib/weaning-dry-off";
import { isStabulationCalf } from "@/lib/stabulation-calf";
import { addDays } from "date-fns";
import Stabulation, { type Animal } from "./StabulationClient";

export const dynamic = "force-dynamic";

export default async function StabulationPage() {
  const rows = await prisma.animal.findMany({
    where: { statut: "ACTIF" },
    orderBy: { nutrav: "asc" },
    select: {
      id: true, nutrav: true, nobovi: true, danais: true, sexbov: true, estGenisse: true, categorie: true,
      sevreFait: true, tarieFaite: true,
      mere: { select: { nutrav: true } },
      velageVeau: { select: { vache: { select: { nutrav: true } } } },
      veauxVelage: { orderBy: { createdAt: "desc" }, take: 1, select: { velage: { select: { vache: { select: { nutrav: true } } } } } },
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
    const finishing = cat === "A_ENGRAISSER" || cat === "ENGRAISSEMENT" ? cat : undefined;
    const motherId = resolveCalfMother(a)?.nutrav;
    const mother = motherId && motherId !== a.nutrav ? active.get(motherId) : undefined;
    const withMother = !a.sevreFait && !!mother && !mother.tarieFaite;
    const kind: Animal["kind"] = cat === "TAUREAU" ? "Taureau" :
      isStabulationCalf(cat, withMother) ? "Veau" :
      cat.includes("GENISSE") ? "Génisse" : "Vache";
    const last = a.velagesVache[0]?.date ?? null;
    const breeding = getCurrentCycleBreeding(a.saillies, last);
    const manual = effectiveManualReproduction(a.reproductionEtatManuel, a.reproductionEtatModifieAt, last);
    const confirmedEmpty = manual === "ROUGE" || (!manual && breeding?.gestation?.etat === "ROUGE");
    const confirmedPregnant = !confirmedEmpty && (manual === "VERT" || manual === "ROSE" || (!manual && breeding?.gestation?.etat === "VERT"));
    const due = confirmedPregnant && breeding ? (breeding.gestation?.dateVelagePrevue ?? addDays(breeding.date, 283)).toISOString().slice(0,10) : undefined;
    const weaning = kind === "Veau" && !a.sevreFait
      ? classifyWeaningWindow(a.danais, 6, today)
      : null;
    return { id: a.nutrav, databaseId: a.id, ...(a.nobovi?.trim() ? { name: a.nobovi.trim() } : {}), kind, age: formatAge(a.danais), finishing, confirmedEmpty, confirmedPregnant,
      ...(due ? { due } : {}),
      ...(kind === "Veau" && mother ? { dam: mother.nutrav } : {}),
      ...(weaning ? {
        weaning: weaning.window === "NOW" && !weaning.reachedThresholdToday ? "aSevrer" : "nonSevres",
        ...(withMother && mother ? { mother: mother.nutrav } : {}),
      } : {}),
    };
  });
  return <Stabulation animals={animals} />;
}
