import type { Prisma } from "@prisma/client";
import { addDays, differenceInCalendarDays, differenceInDays } from "date-fns";
import { effectiveManualReproduction } from "./calving-reproduction-reset.ts";
import { getCurrentCycleBreeding, type DatedBreeding } from "./current-reproduction-cycle.ts";
import { belongsToEchoActionList } from "./echo-request-state.ts";
import { getCategorie, POST_CALVING_REST_DAYS, VELAGE_IMMINENT_DAYS, type EtatGestation } from "./utils.ts";

export const TROUPEAU_REPRO_SELECT = {
  aEchographier: true,
  reproductionEtatManuel: true,
  reproductionEtatModifieAt: true,
  demandesEchographie: {
    where: { etat: { in: ["A_FAIRE", "REALISEE"] } },
    select: { etat: true, clotureeAt: true },
  },
  saillies: {
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      date: true,
      type: true,
      gestation: { select: { etat: true, dateVelagePrevue: true, dateEcho: true, resultatEcho: true, velage: { select: { id: true } } } },
    },
  },
} satisfies Prisma.AnimalSelect;

export type EtatReproductionTroupeau = EtatGestation | "INCONNU" | "DEPASSE";

export const LIBELLES_REPRO_TROUPEAU: Record<EtatReproductionTroupeau, string> = {
  VERT: "Gestante",
  ROSE: "Vêlage proche",
  DEPASSE: "Terme dépassé",
  JAUNE: "À échographier",
  GRIS: "À confirmer",
  ROUGE: "Vide confirmée",
  REPOS: "Repos",
  INCONNU: "Statut à renseigner",
};

export interface SuiviReproductionTroupeau {
  etat: EtatReproductionTroupeau | null;
  aEchographier: boolean;
  joursAvantTerme: number | null;
}

type SaillieTroupeau = DatedBreeding & {
  gestation?: (NonNullable<DatedBreeding["gestation"]> & { dateVelagePrevue: Date | null; resultatEcho?: string | null; velage?: { id: string } | null }) | null;
};

interface AnimalReproductionTroupeau {
  sexbov: string;
  danais: Date;
  estGenisse: boolean;
  categorie: string | null;
  aEchographier: boolean;
  reproductionEtatManuel: string | null;
  reproductionEtatModifieAt: Date | null;
  demandesEchographie: readonly { etat: string }[];
  saillies: SaillieTroupeau[];
  velagesVache: readonly { date: Date }[];
}

const CATEGORIES_REPRO = ["VACHE", "MOYENNE_GENISSE", "GRANDE_GENISSE", "A_ENGRAISSER", "ENGRAISSEMENT"];
const JOUR_PARIS = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", dateStyle: "short" });

export function getSuiviReproductionTroupeau(
  animal: AnimalReproductionTroupeau,
  now: Date,
  postCalvingRestDays = POST_CALVING_REST_DAYS,
) {
  const velage = animal.velagesVache[0]?.date ?? null;
  const saillie = getCurrentCycleBreeding(animal.saillies.filter((saillie) => !saillie.gestation?.velage), velage);
  const aEchographier = animal.sexbov === "F" && belongsToEchoActionList(animal);
  const categorie = getCategorie(animal.sexbov, animal.danais, animal.estGenisse, animal.categorie);
  let manuel = effectiveManualReproduction(animal.reproductionEtatManuel, animal.reproductionEtatModifieAt, velage);
  if (manuel === "ROUGE" && ((velage && (!animal.reproductionEtatModifieAt || animal.reproductionEtatModifieAt < velage))
    || (saillie && animal.reproductionEtatModifieAt && animal.reproductionEtatModifieAt < saillie.date))) {
    manuel = null;
  }

  const gestation = saillie?.gestation;
  const vide = manuel === "ROUGE" || gestation?.etat === "ROUGE" || gestation?.resultatEcho === "VIDE";
  const gestante = manuel === "VERT" || manuel === "ROSE" || gestation?.etat === "VERT" || gestation?.etat === "ROSE";
  const terme = saillie && !vide ? gestation?.dateVelagePrevue ?? addDays(saillie.date, 283) : null;
  const joursAvantTerme = terme ? differenceInCalendarDays(JOUR_PARIS.format(terme), JOUR_PARIS.format(now)) : null;
  const suiviPossible = animal.sexbov === "F" && (CATEGORIES_REPRO.includes(categorie) || saillie || velage || manuel || aEchographier);
  let etat: EtatReproductionTroupeau | null = null;

  if (suiviPossible) {
    if (vide) etat = "ROUGE";
    else if (gestante) {
      if (joursAvantTerme !== null && joursAvantTerme < 0) etat = "DEPASSE";
      else if (joursAvantTerme !== null ? joursAvantTerme <= VELAGE_IMMINENT_DAYS : manuel === "ROSE" || gestation?.etat === "ROSE") etat = "ROSE";
      else etat = "VERT";
    } else if (aEchographier) etat = "JAUNE";
    else if (manuel === "REPOS" || (!saillie && velage && differenceInDays(now, velage) <= postCalvingRestDays)) etat = "REPOS";
    else if (saillie || manuel === "GRIS") etat = "GRIS";
    else etat = "INCONNU";
  }

  return { etat, aEchographier, joursAvantTerme, terme, saillie };
}

export function correspondAuFiltreRepro(suivi: SuiviReproductionTroupeau, filtre?: string): boolean {
  switch (filtre) {
    case "VIDE": return suivi.etat === "ROUGE";
    case "PLEINE": return suivi.etat === "VERT" || suivi.etat === "ROSE" || suivi.etat === "DEPASSE";
    case "IMMINENTE": return suivi.etat === "ROSE";
    case "DEPASSE": return suivi.etat === "DEPASSE";
    case "A_ECO": return suivi.aEchographier;
    case "INCONNU": return suivi.etat === "INCONNU";
    default: return true;
  }
}
