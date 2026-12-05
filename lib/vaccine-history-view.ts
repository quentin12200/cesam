/**
 * Présentation de l'historique vaccinal : filtre d'années, dates compactes d'une cellule et
 * sélection des actes d'un vaccin pour un animal. Tout ceci est de l'AFFICHAGE : le planner
 * (lib/vaccine-grid.ts) calcule toujours à partir de l'historique complet.
 */

export interface ActeHistorique {
  sourceType: "VACCINATION" | "TRAITEMENT";
  sourceId: string | null;
  /** Date ISO (acte réel). */
  date: string;
  vaccin: string;
  medicamentId: string | null;
  protocoleId: string | null;
  etapeProtocoleId: string | null;
  gestationId: string | null;
  voie: string | null;
  dose: number | null;
  uniteDosage: string | null;
}

type IdentiteActe = Pick<ActeHistorique, "sourceType" | "sourceId" | "date" | "vaccin" | "medicamentId">;

export function memeActeVaccinal(a: IdentiteActe, b: IdentiteActe): boolean {
  if (a.sourceId && b.sourceId) return a.sourceType === b.sourceType && a.sourceId === b.sourceId;
  return a.sourceType === b.sourceType && a.date === b.date
    && a.medicamentId === b.medicamentId && a.vaccin === b.vaccin;
}

/** Actes réels conservés dans la ligne, mais sans cellule compatible où les consulter. */
export function actesVaccinauxNonClasses<T extends ActeHistorique>(
  actes: readonly T[],
  cellules: Readonly<Record<string, { actes: readonly IdentiteActe[]; historiquesAValider: readonly IdentiteActe[] }>>,
): T[] {
  const visibles = Object.values(cellules).flatMap((cellule) => [...cellule.actes, ...cellule.historiquesAValider]);
  return actes.filter((acte) => !visibles.some((visible) => memeActeVaccinal(acte, visible)));
}

export const anneeDeDate = (iso: string): number => new Date(iso).getFullYear();

/** Années réellement présentes dans l'historique + année actuelle, de la plus récente à la plus ancienne. */
export function anneesDisponibles(datesIso: readonly string[], anneeCourante: number): number[] {
  const annees = new Set<number>([anneeCourante]);
  for (const date of datesIso) annees.add(anneeDeDate(date));
  return [...annees].sort((a, b) => b - a);
}

/** `null` = tout l'historique. Filtre d'affichage uniquement. */
export function filtrerParAnnees<T extends { date: string }>(actes: readonly T[], annees: ReadonlySet<number> | null): T[] {
  return annees === null ? [...actes] : actes.filter((acte) => annees.has(anneeDeDate(acte.date)));
}

const jourMois = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" });
const jourMoisAn = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });

/**
 * Dates affichées dans une cellule (actes triés par date croissante) : les `max` plus récentes
 * parmi les années affichées, puis le nombre restant (« +2 »). L’année est ajoutée aux dates hors de
 * l’année en cours.
 */
export function datesCompactes(
  actes: readonly { date: string }[],
  annees: ReadonlySet<number> | null,
  max = 2,
  anneeCourante = new Date().getFullYear(),
): { libelles: string[]; reste: number; total: number } {
  const retenus = filtrerParAnnees(actes, annees).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const visibles = retenus.slice(Math.max(0, retenus.length - max));
  const libelles = visibles.map((acte) => {
    const date = new Date(acte.date);
    const format = date.getFullYear() === anneeCourante ? jourMois : jourMoisAn;
    return format.format(date);
  });
  return { libelles, reste: retenus.length - visibles.length, total: retenus.length };
}

const normaliser = (valeur: string) => valeur.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().replace(/\s+/g, " ").toLocaleUpperCase("fr");

/**
 * Tous les actes réels (Vaccination + Traitement déjà unifiés) d'UN médicament pour un animal.
 * L'identité réelle du médicament prime : deux vaccins d'un même protocole (ex. administrés le
 * même jour) ne partagent JAMAIS leur historique. Le nom ne sert qu'aux anciennes vaccinations
 * saisies sans medicamentId.
 */
export function actesDuVaccin<T extends ActeHistorique>(
  actes: readonly T[],
  medicament: { id: string | null; nom: string },
): T[] {
  const nom = normaliser(medicament.nom);
  return actes
    .filter((acte) => acte.medicamentId != null
      ? acte.medicamentId === medicament.id
      : normaliser(acte.vaccin) === nom)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/**
 * Actes réels explicitement rattachés à une étape. Cette sélection sert uniquement au rendu :
 * elle permet notamment de montrer un entretien ancien sans le confondre avec l'entretien dû
 * pour la gestation courante.
 */
export function actesHistoriquesEtape<T extends { date: string; etapeProtocoleId: string | null }>(
  actes: readonly T[],
  etapeId: string,
): T[] {
  return actes
    .filter((acte) => acte.etapeProtocoleId === etapeId)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}
