import "server-only";

import { cleEcheance } from "@/lib/vaccine-agenda-decisions";
import { extraireActionsPrevues } from "@/lib/vaccine-grid";
import { chargerGrilleVaccinale } from "@/lib/vaccine-grid-data";
import { actionVaccinPertinente, ecartJoursVaccin, jourVaccinAccueil, type ActionVaccinAccueil } from "@/lib/vaccine-home-summary";

export async function getVaccinsAccueil(date = new Date()) {
  const aujourdHui = jourVaccinAccueil(date);
  const { grille } = await chargerGrilleVaccinale();
  const actions: ActionVaccinAccueil[] = extraireActionsPrevues(grille).map((action) => ({
    cle: cleEcheance({
      ...action,
      dateMin: action.dateMin.toISOString(),
      dateMax: action.dateMax.toISOString(),
      dateVelageReference: action.dateVelageReference?.toISOString() ?? null,
    }),
    animalId: action.animalId,
    vaccin: action.medicamentNom,
    rappel: action.typeEtape === "ENTRETIEN" || /\b(?:rappel|primo\s*2)\b/i.test(action.etapeLabel),
    debut: ecartJoursVaccin(action.dateMin, aujourdHui),
    fin: ecartJoursVaccin(action.dateMax, aujourdHui),
  }));
  return {
    aujourdHui,
    actions: actions.filter(actionVaccinPertinente),
    lireDecisions: process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "labo",
  };
}
