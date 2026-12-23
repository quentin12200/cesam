import { configurationQuestionnaireLieeAuVelage, lireConfigurationQuestionnaire } from "./vaccine-protocol-questionnaire.ts";

export interface VaccinationSessionPreset {
  protocoleId: string;
  vaccin: string;
  medicamentId: string;
  voie: string;
  dose: number | null;
  uniteDosage: string | null;
  animaux: Array<{
    animalId: string;
    nutrav: string;
    etapeProtocoleId: string;
    gestationId: string | null;
    typeInjection: string | null;
  }>;
}

export function nutravsSelectionnes<T extends { animalId: string; nutrav: string }>(
  lignes: ReadonlyArray<T>,
  selection: ReadonlySet<string>
): string[] {
  return lignes.filter((ligne) => selection.has(ligne.animalId)).map((ligne) => ligne.nutrav);
}

export function gestationIdAEnregistrer(
  etapes: ReadonlyArray<{ reference: string }>,
  gestationId: string | null | undefined,
  configurationQuestionnaireJson?: string | null,
): string | null {
  const configuration = lireConfigurationQuestionnaire(configurationQuestionnaireJson);
  const lieAuVelage = configuration
    ? configurationQuestionnaireLieeAuVelage(configuration)
    : etapes.some((etape) => etape.reference === "VELAGE");
  return lieAuVelage ? gestationId || null : null;
}

export function vaccinationAppartientAuCycleCourant(
  protocoleLieAuVelage: boolean,
  vaccinationGestationId: string | null,
  gestationIdCourante: string | null | undefined,
  dateVaccination?: Date | null,
  dateSaillieCourante?: Date | null,
): boolean {
  if (!protocoleLieAuVelage) return true;
  if (!gestationIdCourante || vaccinationGestationId !== gestationIdCourante) return false;
  // Un rattachement peut avoir été enregistré rétrospectivement sur la mauvaise gestation.
  // Un acte antérieur à la saillie ne peut jamais valider le cycle courant.
  const jour = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(d);
  if (dateVaccination && dateSaillieCourante && Number.isFinite(dateVaccination.getTime()) && Number.isFinite(dateSaillieCourante.getTime())) {
    return jour(dateVaccination) >= jour(dateSaillieCourante);
  }
  return true;
}

export function regrouperActesVaccinaux<T>(
  actes: ReadonlyArray<T>,
  medicamentId: (acte: T) => string | null,
  etapeProtocoleId: (acte: T) => string,
): Array<{ cle: string; actes: T[] }> {
  const groupes = new Map<string, T[]>();
  for (const acte of actes) {
    const cle = `${medicamentId(acte) ?? ""}|${etapeProtocoleId(acte)}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), acte]);
  }
  return [...groupes].map(([cle, actesGroupe]) => ({ cle, actes: actesGroupe }));
}
