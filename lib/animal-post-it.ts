export const ANIMAL_POST_IT_PREFIX = "post-it-animal:";
export const ANIMAL_POST_IT_MAX_LENGTH = 280;

export type AnimalPostIt = { texte: string; rappelVelage: boolean };

export function animalPostItId(animalId: string): string {
  return ANIMAL_POST_IT_PREFIX + animalId;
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
