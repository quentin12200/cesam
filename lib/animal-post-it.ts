import { differenceInCalendarDays } from "date-fns";

export const ANIMAL_POST_IT_PREFIX = "post-it-animal:";
export const ANIMAL_POST_IT_MAX_LENGTH = 280;
export const RAPPEL_VELAGE_JOURS = 7;

const jourParis = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", dateStyle: "short" });

export type AnimalPostIt = { texte: string; rappelVelage: boolean };

export function animalPostItId(animalId: string): string {
  return ANIMAL_POST_IT_PREFIX + animalId;
}

export function joursAvantTermePourRappel(terme: Date, maintenant: Date): number | null {
  const jours = differenceInCalendarDays(jourParis.format(terme), jourParis.format(maintenant));
  return jours <= RAPPEL_VELAGE_JOURS ? jours : null;
}

export function lireAnimalPostIt(raw: string | null | undefined): AnimalPostIt | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (typeof data?.texte === "string" && data.texte.trim() && typeof data.rappelVelage === "boolean") {
      return { texte: data.texte, rappelVelage: data.rappelVelage };
    }
  } catch {
    return null;
  }
  return null;
}
