import { echeanceVisible } from "./vaccine-agenda-decisions.ts";

type TypeLigne = "RAPPEL_RETARD" | "FIN_PROCHE" | "RAPPEL" | "PRETS";

export interface ActionVaccinAccueil {
  cle: string;
  animalId: string;
  vaccin: string;
  rappel: boolean;
  sansDateLimite?: boolean;
  debut: number;
  fin: number;
}

export interface LigneVaccinAccueil {
  cle: string;
  vaccin: string;
  type: TypeLigne;
  jours: number;
  nombre: number;
  proches: number;
}

const horizonRappels = 7;
const alerteFinFenetre = 3;
const ordre: Record<TypeLigne, number> = { RAPPEL_RETARD: 0, FIN_PROCHE: 1, RAPPEL: 2, PRETS: 3 };
const calendrierParis = new Intl.DateTimeFormat("fr-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function jourVaccinAccueil(date: Date): string {
  const champs = Object.fromEntries(calendrierParis.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${champs.year}-${champs.month}-${champs.day}`;
}

export function ecartJoursVaccin(date: Date, aujourdHui: string): number {
  return (Date.parse(jourVaccinAccueil(date)) - Date.parse(aujourdHui)) / 86_400_000;
}

export function actionVaccinPertinente(action: ActionVaccinAccueil): boolean {
  return action.rappel ? action.debut <= horizonRappels : action.debut <= 0;
}

export function resumerVaccinsAccueil(
  actions: ActionVaccinAccueil[],
  aujourdHui: string,
  decisions: Record<string, string>,
): LigneVaccinAccueil[] {
  const lignes = new Map<string, { vaccin: string; type: TypeLigne; jours: number; animaux: Set<string>; proches: Set<string> }>();
  for (const action of actions) {
    if (!actionVaccinPertinente(action) || !echeanceVisible(decisions[action.cle], aujourdHui)) continue;

    const type: TypeLigne = action.fin < 0 ? "RAPPEL_RETARD"
      : action.rappel ? "RAPPEL"
      : !action.sansDateLimite && action.fin <= alerteFinFenetre ? "FIN_PROCHE" : "PRETS";
    const jours = type === "RAPPEL" ? Math.max(0, action.debut) : action.fin;
    const parJour = type === "RAPPEL" ? jours : null;
    const cle = JSON.stringify([action.vaccin, type === "FIN_PROCHE" ? "PRETS" : type, parJour]);
    const groupe = lignes.get(cle) ?? { vaccin: action.vaccin, type, jours, animaux: new Set<string>(), proches: new Set<string>() };
    groupe.jours = Math.min(groupe.jours, jours);
    groupe.animaux.add(action.animalId);
    if (type === "FIN_PROCHE") {
      groupe.type = "FIN_PROCHE";
      groupe.proches.add(action.animalId);
    }
    lignes.set(cle, groupe);
  }

  return Array.from(lignes, ([cle, { animaux, proches, ...ligne }]) => ({ cle, ...ligne, nombre: animaux.size, proches: proches.size }))
    .sort((a, b) => ordre[a.type] - ordre[b.type] || a.jours - b.jours || a.vaccin.localeCompare(b.vaccin, "fr"));
}
